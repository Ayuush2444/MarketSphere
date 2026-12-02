import { Router } from 'express';
import { z } from 'zod';
import { sql } from 'drizzle-orm';
import { db,pool,transaction } from './db.js';
import { authorize } from './auth.js';
import { cents,conflict,missing,Problem,text,uuid } from './http.js';

export const catalog = Router();
const variantInput=z.object({sku:text,label:text,price:cents});
const productFieldsInput = z.object({title:text,description:z.string().trim().min(1).max(4000),
  category:text,brand:text,image_url:z.url({protocol:/^https?$/}).nullable().optional(),
  attributes:z.record(z.string().max(50),z.string().max(100)),
  status:z.enum(['active','draft','archived'])});
const input=productFieldsInput.extend({attributes:productFieldsInput.shape.attributes.default({}),
  status:productFieldsInput.shape.status.default('active'),variants:z.array(variantInput).min(1).max(20)});
const productFields = sql`p.id,p.title,p.description,p.brand,p.category,p.image_url,p.attributes,s.store,
  (SELECT min(price) FROM variants WHERE product_id=p.id) AS price,
  (SELECT avg(rating)::numeric(3,2) FROM reviews WHERE product_id=p.id AND status='visible') AS rating`;
catalog.get('/products',async (req,res) => {
  const query = z.object({q:z.string().trim().max(100).default(''),category:z.string().max(200).default(''),
    sort:z.enum(['recent','price_asc','price_desc']).default('recent'),page:z.coerce.number().int().min(1).max(1000).default(1),
    limit:z.coerce.number().int().min(1).max(48).default(12)}).parse(req.query);
  const sort = {recent:sql`p.updated_at DESC`,price_asc:sql`price ASC`,price_desc:sql`price DESC`}[query.sort];
  const rows = await db.execute(sql`SELECT ${productFields},count(*) OVER()::int AS count FROM products p JOIN sellers s ON p.seller_id=s.user_id
    WHERE p.status='active' AND s.status='active' AND (${query.category}='' OR p.category=${query.category})
    AND (${query.q}='' OR to_tsvector('simple',p.title || ' ' || p.description || ' ' || p.brand) @@ websearch_to_tsquery('simple',${query.q}))
    ORDER BY ${sort},p.id LIMIT ${query.limit} OFFSET ${(query.page-1)*query.limit}`);
  res.json({items:rows.rows.map(({count,...item})=>item),total:rows.rows[0]?.count ?? 0,page:query.page,limit:query.limit});
});
catalog.get('/categories',async (_req,res) => {
  const result = await pool.query("SELECT DISTINCT category FROM products p JOIN sellers s ON p.seller_id=s.user_id WHERE p.status='active' AND s.status='active' ORDER BY category");
  res.json(result.rows.map(row=>row.category));
});
catalog.get('/products/:id',async (req,res) => {
  const id = uuid.parse(req.params.id);
  const result = await db.execute(sql`SELECT ${productFields} FROM products p JOIN sellers s ON p.seller_id=s.user_id WHERE p.id=${id} AND p.status='active' AND s.status='active'`);
  const product = result.rows[0];
  if(!product) throw missing();
  const [variants,reviews] = await Promise.all([
    pool.query('SELECT v.id,v.sku,v.label,v.price,COALESCE(sum(st.on_hand-st.reserved),0)::int AS available FROM variants v LEFT JOIN stock st ON st.variant_id=v.id WHERE product_id=$1 GROUP BY v.id ORDER BY v.sku',[id]),
    pool.query("SELECT u.name,r.rating,r.body,r.seller_response FROM reviews r JOIN users u ON u.id=r.user_id WHERE product_id=$1 AND status='visible' ORDER BY u.name",[id])
  ]);
  res.json({...product,variants:variants.rows,reviews:reviews.rows});
});
catalog.get('/seller/profile',authorize('seller'),async (req,res) => {
  res.json((await pool.query('SELECT * FROM sellers WHERE user_id=$1',[req.account!.id])).rows[0]);
});
catalog.get('/seller/products',authorize('seller'),async (req,res) => {
  const result = await pool.query('SELECT p.*,COALESCE(jsonb_agg(to_jsonb(v) ORDER BY v.sku) FILTER(WHERE v.id IS NOT NULL),\'[]\') variants FROM products p LEFT JOIN variants v ON v.product_id=p.id WHERE seller_id=$1 GROUP BY p.id ORDER BY updated_at DESC',[req.account!.id]);
  res.json(result.rows);
});
catalog.post('/seller/products',authorize('seller'),async (req,res) => {
  const data = input.parse(req.body);
  const seller = req.account!.id;
  const created = await transaction(async client => {
    const profile = (await client.query("SELECT status FROM sellers WHERE user_id=$1 FOR SHARE",[seller])).rows[0];
    if (profile?.status!=='active') throw new Problem(403,'INACTIVE_SELLER','Seller approval is required.');
    const result = await client.query('INSERT INTO products(seller_id,title,description,category,brand,image_url,attributes,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
      [seller,data.title,data.description,data.category,data.brand,data.image_url,data.attributes,data.status]);
    for(const variant of data.variants) await client.query('INSERT INTO variants(product_id,sku,label,price) VALUES($1,$2,$3,$4)',[result.rows[0].id,variant.sku,variant.label,variant.price]);
    return result.rows[0];
  });
  res.status(201).json(created);
});
catalog.patch('/seller/products/:id',authorize('seller'),async (req,res) => {
  const id = uuid.parse(req.params.id);
  const data = productFieldsInput.partial().parse(req.body);
  const result = await pool.query(`UPDATE products p SET title=COALESCE($3,title),description=COALESCE($4,description),category=COALESCE($5,category),
     brand=COALESCE($6,brand),image_url=CASE WHEN $7 THEN $8 ELSE image_url END,attributes=COALESCE($9,attributes),
     status=COALESCE($10,p.status),updated_at=now() FROM sellers s WHERE p.id=$1 AND p.seller_id=$2 AND s.user_id=$2 AND s.status='active' RETURNING p.*`,
    [id,req.account!.id,data.title,data.description,data.category,data.brand,'image_url' in data,data.image_url,data.attributes,data.status]);
  if(!result.rowCount) throw missing();
  res.json(result.rows[0]);
});
catalog.post('/seller/products/:id/variants',authorize('seller'),async(req,res)=>{
  const product=uuid.parse(req.params.id), seller=req.account!.id;
  const v=variantInput.parse(req.body);
  const result=await pool.query(`INSERT INTO variants(product_id,sku,label,price)
    SELECT p.id,$3,$4,$5 FROM products p JOIN sellers s ON s.user_id=p.seller_id WHERE p.id=$1 AND p.seller_id=$2 AND s.status='active' RETURNING *`,
    [product,seller,v.sku,v.label,v.price]);
  if(!result.rowCount) throw missing();
  res.status(201).json(result.rows[0]);
});
catalog.patch('/seller/products/:id/variants/:variant',authorize('seller'),async(req,res)=>{
  const product=uuid.parse(req.params.id), variant=uuid.parse(req.params.variant);
  const v=variantInput.partial().parse(req.body);
  const result=await pool.query(`UPDATE variants v SET sku=COALESCE($4,v.sku),label=COALESCE($5,v.label),price=COALESCE($6,v.price)
    FROM products p JOIN sellers s ON s.user_id=p.seller_id WHERE p.id=$1 AND v.product_id=p.id AND v.id=$2 AND s.user_id=$3 AND s.status='active' RETURNING v.*`,
    [product,variant,req.account!.id,v.sku,v.label,v.price]);
  if(!result.rowCount) throw missing();
  res.json(result.rows[0]);
});
catalog.post('/products/:id/reviews',authorize('customer'),async (req,res) => {
  const id = uuid.parse(req.params.id);
  const input = z.object({rating:z.number().int().min(1).max(5),body:z.string().trim().min(3).max(2000)}).parse(req.body);
  const result = await pool.query(`INSERT INTO reviews(product_id,user_id,rating,body)
    SELECT $1,$2,$3,$4 WHERE EXISTS(SELECT FROM orders o JOIN order_items i ON i.order_id=o.id JOIN variants v ON v.id=i.variant_id
    JOIN shipments s ON s.order_id=o.id AND s.seller_id=i.seller_id WHERE o.user_id=$2 AND v.product_id=$1 AND s.status='delivered') RETURNING status`,
    [id,req.account!.id,input.rating,input.body]);
  if(!result.rowCount) throw conflict('A delivered purchase is required to leave a review.');
  res.status(201).json(result.rows[0]);
});
catalog.patch('/products/:id/reviews/:user',authorize('seller','support','admin'),async (req,res) => {
  const id=uuid.parse(req.params.id), reviewer=uuid.parse(req.params.user);
  const seller = req.account!.role==='seller';
  const result = seller
    ? await pool.query('UPDATE reviews r SET seller_response=$3 FROM products p WHERE r.product_id=$1 AND r.user_id=$2 AND p.id=r.product_id AND p.seller_id=$4 RETURNING r.*',[id,reviewer,z.object({response:text}).parse(req.body).response,req.account!.id])
    : await pool.query('UPDATE reviews SET status=$3 WHERE product_id=$1 AND user_id=$2 RETURNING *',[id,reviewer,z.object({status:z.enum(['visible','hidden'])}).parse(req.body).status]);
  if(!result.rowCount) throw missing();
  res.json(result.rows[0]);
});
