import {Router} from 'express';
import {z} from 'zod';
import {pool} from './db.js';
import {authorize} from './auth.js';
import {Problem,uuid} from './http.js';

export const intelligence=Router();
async function callService(route:string,body:unknown) {
  try {
    const response=await fetch(new URL(route,process.env.PYTHON_URL??'http://127.0.0.1:8100'),{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(1500)
    });
    if(!response.ok) throw new Error('Upstream refused request');
    return await response.json();
  } catch {
    throw new Problem(503,'INTELLIGENCE_UNAVAILABLE','Catalog intelligence is temporarily unavailable.');
  }
}
intelligence.get('/products/:id/recommendations',async(req,res)=>{
  const id=uuid.parse(req.params.id);
  const category=(await pool.query("SELECT p.category FROM products p JOIN sellers s ON s.user_id=p.seller_id WHERE p.id=$1 AND p.status='active' AND s.status='active'",[id])).rows[0]?.category;
  if(!category) {res.json({items:[],strategy:'empty'});return;}
  const candidates=(await pool.query(`SELECT p.id,p.title,p.category,p.image_url,
    (SELECT min(price) FROM variants WHERE product_id=p.id) price,
    LEAST(1000000,COALESCE((SELECT sum(i.quantity) FROM order_items i JOIN orders o ON o.id=i.order_id JOIN variants v ON v.id=i.variant_id WHERE v.product_id=p.id
      AND o.status NOT IN ('pending','cancelled')),0))::int popularity
    FROM products p JOIN sellers s ON s.user_id=p.seller_id WHERE p.id<>$1 AND p.status='active' AND s.status='active'
    AND EXISTS(SELECT 1 FROM variants v JOIN stock st ON st.variant_id=v.id WHERE product_id=p.id AND st.on_hand>st.reserved)
    ORDER BY (p.category=$2) DESC,p.updated_at DESC,p.id LIMIT 250`,[id,category])).rows;
  const lookup=new Map(candidates.map(p=>[p.id,p]));
  const ranking=z.object({items:z.array(z.object({id:uuid})),strategy:z.string()}).parse(await callService('/v1/recommendations',{
    candidates:candidates.map(({id,category,popularity})=>({id,category,popularity})),signals:[{category,event:'view'}],limit:3
  }));
  res.json({items:ranking.items.map(row=>lookup.get(row.id)).filter(Boolean),strategy:ranking.strategy});
});
intelligence.post('/seller/feed/normalize',authorize('seller'),async(req,res)=>{
  const input=z.object({rows:z.array(z.record(z.string(),z.unknown())).max(5000)}).parse(req.body);
  res.json(await callService('/v1/feeds/normalize',input));
});
