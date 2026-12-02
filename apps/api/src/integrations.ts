import type pg from 'pg';
import { Router } from 'express';
import { z } from 'zod';
import sharp from 'sharp';
import { authorize } from './auth.js';
import { pool,transaction } from './db.js';
import { missing,Problem,uuid } from './http.js';

type Email={id:string;user_id:string;subject:string;body:string};
interface EmailTransport { deliver(client:pg.PoolClient,message:Email):Promise<void> }
const localEmail:EmailTransport={
  async deliver(client,message){
    await client.query('INSERT INTO captured_email(id,user_id,subject,body) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',
      [message.id,message.user_id,message.subject,message.body]);
  }
};
export async function queueOrderEmail(client:pg.PoolClient,orderId:string,eventKey:string,subject:string) {
  await client.query(`INSERT INTO notification_outbox(user_id,event_key,subject,body)
    SELECT user_id,$2,$3,$3||' for MarketSphere order #'||number||'.' FROM orders WHERE id=$1
    ON CONFLICT(event_key) DO NOTHING`,[orderId,eventKey,subject]);
}
export async function sendPendingEmail(transport:EmailTransport=localEmail){
  await transaction(async client=>{
    const messages=(await client.query<Email>(`SELECT id,user_id,subject,body FROM notification_outbox
      WHERE delivered_at IS NULL ORDER BY created_at LIMIT 50 FOR UPDATE SKIP LOCKED`)).rows;
    for(const message of messages){
      await transport.deliver(client,message);
      await client.query('UPDATE notification_outbox SET delivered_at=now() WHERE id=$1',[message.id]);
    }
  });
}
interface ImageStorage {
  save(client:pg.PoolClient,id:string,data:Buffer):Promise<void>;
  remove(client:pg.PoolClient,id:string):Promise<boolean>;
  read(id:string):Promise<Buffer|undefined>;
}
const localImages:ImageStorage={
  async save(client,id,data){
    await client.query(`INSERT INTO product_images(product_id,contents) VALUES($1,$2)
      ON CONFLICT(product_id) DO UPDATE SET contents=EXCLUDED.contents,updated_at=now()`,[id,data]);
  },
  async remove(client,id){
    return !!(await client.query('DELETE FROM product_images WHERE product_id=$1',[id])).rowCount;
  },
  async read(id){
    const image=await pool.query(`SELECT i.contents FROM product_images i JOIN products p ON p.id=i.product_id
      JOIN sellers s ON s.user_id=p.seller_id WHERE p.id=$1 AND p.status='active' AND s.status='active'`,[id]);
    return image.rows[0]?.contents;
  }
};

export const integrations=Router();
integrations.get('/account/email',authorize('customer'),async(req,res)=>{
  const mail=await pool.query('SELECT id,subject,body,captured_at FROM captured_email WHERE user_id=$1 ORDER BY captured_at DESC LIMIT 50',[req.account!.id]);
  res.json(mail.rows);
});
integrations.get('/media/:id',async(req,res)=>{
  const image=await localImages.read(uuid.parse(req.params.id));
  if(!image) throw missing();
  res.set('Cache-Control','public, max-age=60').type('image/jpeg').send(image);
});
const imageInput=z.object({data:z.base64().min(16).max(220000)});
async function normalizeImage(buffer:Buffer){
  try {
    const source=sharp(buffer,{limitInputPixels:9_000_000,failOn:'error'});
    const metadata=await source.metadata();
    if(!['jpeg','png','webp'].includes(metadata.format??'')||(metadata.pages??1)>1) throw new Error('Unsupported format');
    const normalized=await source.rotate().resize(1000,1000,{fit:'inside',withoutEnlargement:true})
      .flatten({background:'#fff'}).jpeg({quality:76}).toBuffer();
    if(normalized.length>250000) throw new Error('Output too large');
    return normalized;
  } catch {
    throw new Problem(400,'INVALID_IMAGE','Upload a still JPEG, PNG or WebP with up to 9 megapixels.');
  }
}
integrations.put('/seller/products/:id/image',authorize('seller'),async(req,res)=>{
  const id=uuid.parse(req.params.id), seller=req.account!.id;
  const {data}=imageInput.parse(req.body);
  const contents=await normalizeImage(Buffer.from(data,'base64'));
  const path='/gateway/media/'+id;
  await transaction(async client=>{
    const owned=await client.query(`SELECT p.id FROM products p JOIN sellers s ON s.user_id=p.seller_id
      WHERE p.id=$1 AND p.seller_id=$2 AND s.status='active' FOR UPDATE OF p`,[id,seller]);
    if(!owned.rowCount) throw missing();
    await localImages.save(client,id,contents);
    await client.query('UPDATE products SET image_url=$2,updated_at=now() WHERE id=$1',[id,path]);
  });
  res.json({image_url:path});
});
integrations.delete('/seller/products/:id/image',authorize('seller'),async(req,res)=>{
  const id=uuid.parse(req.params.id), seller=req.account!.id;
  await transaction(async client=>{
    const owned=await client.query('SELECT id FROM products WHERE id=$1 AND seller_id=$2 FOR UPDATE',[id,seller]);
    if(!owned.rowCount) throw missing();
    if(await localImages.remove(client,id)) await client.query('UPDATE products SET image_url=NULL WHERE id=$1 AND image_url=$2',[id,'/gateway/media/'+id]);
  });
  res.status(204).end();
});
