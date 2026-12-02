import { createHash,createHmac,timingSafeEqual,randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type pg from 'pg';
import {pool,transaction} from './db.js';
import {authorize} from './auth.js';
import {queueOrderEmail} from './integrations.js';
import {conflict,key,missing,Problem,quantity,text,uuid} from './http.js';

export const commerce=Router();
const methods={standard:599,express:1299};
const customer=authorize('customer');
const checkoutInput=z.object({address:uuid,method:z.enum(['standard','express']),
  coupon:z.string().trim().toUpperCase().max(50).optional().transform(value=>value||undefined)});
const address=z.object({label:text,recipient:text,street:text,city:text,postal_code:text});
const outcome=z.enum(['success','failure','cancel']);
commerce.get('/shipping/rates',(_req,res)=>{res.json(methods);});
commerce.get('/addresses',customer,async(req,res)=>{
  res.json((await pool.query('SELECT id,label,recipient,street,city,postal_code FROM addresses WHERE user_id=$1 ORDER BY label',[req.account!.id])).rows);
});
commerce.post('/addresses',customer,async(req,res)=>{
  const d=address.parse(req.body);
  res.status(201).json((await pool.query('INSERT INTO addresses(user_id,label,recipient,street,city,postal_code) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,label,recipient,street,city,postal_code',[req.account!.id,d.label,d.recipient,d.street,d.city,d.postal_code])).rows[0]);
});
commerce.delete('/addresses/:id',customer,async(req,res)=>{
  if(!(await pool.query('DELETE FROM addresses WHERE id=$1 AND user_id=$2',[uuid.parse(req.params.id),req.account!.id])).rowCount) throw missing();
  res.status(204).end();
});
const cartLines=`SELECT c.variant_id,c.quantity,p.title,v.label,v.price,s.status AS seller_status,p.status,
  COALESCE((SELECT sum(on_hand-reserved)::int FROM stock WHERE variant_id=v.id),0) AS available
  FROM carts c JOIN variants v ON c.variant_id=v.id JOIN products p ON p.id=v.product_id JOIN sellers s ON s.user_id=p.seller_id WHERE c.user_id=$1`;
commerce.get('/cart',customer,async(req,res)=>{
  const items=(await pool.query(cartLines+' ORDER BY p.title',[req.account!.id])).rows;
  res.json({items,subtotal:items.reduce((sum,item)=>sum+item.quantity*item.price,0)});
});
commerce.put('/cart/:variant',customer,async(req,res)=>{
  const qty=quantity.parse(req.body?.quantity), variant=uuid.parse(req.params.variant), user=req.account!.id;
  await transaction(async client=>{
    await client.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user]);
    const result=await client.query(`INSERT INTO carts(user_id,variant_id,quantity)
      SELECT $1,v.id,$3::int FROM variants v JOIN products p ON p.id=v.product_id JOIN sellers s ON s.user_id=p.seller_id
      WHERE v.id=$2 AND p.status='active' AND s.status='active'
      AND (SELECT COALESCE(sum(on_hand-reserved),0) FROM stock WHERE variant_id=v.id)>=$3
      ON CONFLICT(user_id,variant_id) DO UPDATE SET quantity=EXCLUDED.quantity,updated_at=now() RETURNING variant_id`,[user,variant,qty]);
    if(!result.rowCount) throw conflict('Requested quantity is unavailable.');
  });
  res.status(204).end();
});
commerce.delete('/cart/:variant',customer,async(req,res)=>{
  await transaction(async client=>{
    await client.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[req.account!.id]);
    await client.query('DELETE FROM carts WHERE user_id=$1 AND variant_id=$2',[req.account!.id,uuid.parse(req.params.variant)]);
  });
  res.status(204).end();
});
type Line={variant_id:string; warehouse_id:string; seller_id:string; title:string; quantity:number; price:number; commission_bps:number; discount:number};
export function distributeDiscount(lines: {quantity:number;price:number}[], amount:number):number[] {
  const total=lines.reduce((sum,line)=>sum+line.quantity*line.price,0);
  let previous=0, running=0;
  return lines.map(line=>{
    running+=line.quantity*line.price;
    const allocated=total ? Number(BigInt(amount)*BigInt(running)/BigInt(total)) : 0;
    const share=allocated-previous;
    previous=allocated;
    return share;
  });
}
commerce.post('/checkout',customer,async(req,res)=>{
  const d=checkoutInput.parse(req.body), idem=key.parse(req.header('Idempotency-Key')), user=req.account!.id;
  const hash=createHash('sha256').update(JSON.stringify(d)).digest('hex');
  const result=await transaction(async client=>{
    await client.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user]);
    const prior=(await client.query('SELECT * FROM orders WHERE user_id=$1 AND idempotency_key=$2',[user,idem])).rows[0];
    if(prior) {
      if(prior.request_hash!==hash) throw conflict('This key was already used for a different checkout.');
      return {order:prior,replayed:true};
    }
    const shipTo=(await client.query('SELECT recipient,street,city,postal_code FROM addresses WHERE id=$1 AND user_id=$2',[d.address,user])).rows[0];
    if(!shipTo) throw missing();
    const cart=(await client.query(`SELECT c.variant_id,c.quantity,v.price,p.title,p.status,s.status AS seller_status,s.user_id AS seller_id,s.commission_bps
      FROM carts c JOIN variants v ON c.variant_id=v.id JOIN products p ON p.id=v.product_id JOIN sellers s ON s.user_id=p.seller_id
      WHERE c.user_id=$1 ORDER BY c.variant_id FOR SHARE OF v,p,s`,[user])).rows;
    if(!cart.length || cart.length>100 || cart.some(item=>item.status!=='active'||item.seller_status!=='active')) throw conflict('Review your cart before checking out.');
    const lines:Line[]=[];
    for(const item of cart) {
      const warehouses=(await client.query('SELECT warehouse_id,on_hand-reserved AS free FROM stock WHERE variant_id=$1 ORDER BY warehouse_id FOR UPDATE',[item.variant_id])).rows;
      let remaining=item.quantity;
      for(const warehouse of warehouses) {
        const quantity=Math.min(warehouse.free,remaining);
        if(quantity>0) lines.push({...item,warehouse_id:warehouse.warehouse_id,quantity,discount:0});
        remaining-=quantity;
        if(!remaining) break;
      }
      if(remaining) throw conflict('Stock changed for '+item.title+'. Adjust your cart.');
    }
    const subtotal=lines.reduce((sum,line)=>sum+line.quantity*line.price,0);
    if(subtotal>100000000) throw conflict('Order exceeds the local checkout limit.');
    let discount=0;
    if(d.coupon) {
      const promo=(await client.query('SELECT * FROM coupons WHERE code=$1 AND expires_at>now() FOR UPDATE',[d.coupon])).rows[0];
      if(!promo) throw conflict('Coupon is invalid or expired.');
      const uses=Number((await client.query("SELECT count(*) FROM orders WHERE coupon=$1 AND status<>'cancelled'",[d.coupon])).rows[0].count);
      const eligible=lines.filter(line=>!promo.seller_id || line.seller_id===promo.seller_id);
      const amount=eligible.reduce((sum,l)=>sum+l.price*l.quantity,0);
      if(!amount || amount<promo.minimum || uses>=promo.max_uses) throw conflict('Coupon requirements have not been met.');
      discount=promo.kind==='fixed'?Math.min(amount,promo.amount):Math.floor(amount*promo.amount/100);
      distributeDiscount(eligible,discount).forEach((share,index)=>{eligible[index].discount=share;});
    }
    const tax=Math.round((subtotal-discount)*0.075), shipping=methods[d.method];
    const order=(await client.query(`INSERT INTO orders(user_id,idempotency_key,request_hash,subtotal,discount,tax,shipping,address,shipping_method,coupon,expires_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,now()+interval '15 minutes') RETURNING *`,[user,idem,hash,subtotal,discount,tax,shipping,shipTo,d.method,d.coupon])).rows[0];
    for(const line of lines) {
      await client.query('INSERT INTO order_items(order_id,variant_id,warehouse_id,seller_id,title,quantity,price,discount,commission_bps) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',
      [order.id,line.variant_id,line.warehouse_id,line.seller_id,line.title,line.quantity,line.price,line.discount,line.commission_bps]);
      await movement(client,line,'reserve',0,line.quantity,order.id,user);
    }
    await client.query('INSERT INTO payments(order_id) VALUES($1)',[order.id]);
    await client.query('DELETE FROM carts WHERE user_id=$1',[user]);
    return {order,replayed:false};
  });
  res.status(result.replayed?200:201).json(publicOrder(result.order));
});
function publicOrder(row:Record<string,unknown>) {
  const {request_hash,idempotency_key,...order}=row;
  return order;
}
export async function movement(client:pg.PoolClient,line:{variant_id:string;warehouse_id:string},operation:string,delta:number,reserved:number,reference:string,actor?:string) {
  const result=await client.query(`INSERT INTO movements(variant_id,warehouse_id,operation,delta,reserved_delta,reference,actor)
    VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING id`,[line.variant_id,line.warehouse_id,operation,delta,reserved,reference,actor]);
  if(!result.rowCount) return false;
  const updated=await client.query('UPDATE stock SET on_hand=on_hand+$3,reserved=reserved+$4 WHERE variant_id=$1 AND warehouse_id=$2 AND on_hand+$3>=0 AND reserved+$4 BETWEEN 0 AND on_hand+$3',[line.variant_id,line.warehouse_id,delta,reserved]);
  if(!updated.rowCount) throw conflict('Insufficient stock for this movement.');
  return true;
}
async function closeOrder(client:pg.PoolClient,order:string,paid:boolean) {
  const lines=(await client.query('SELECT * FROM order_items WHERE order_id=$1 ORDER BY variant_id,warehouse_id',[order])).rows;
  for(const line of lines) await movement(client,line,paid?'consume':'release',paid?-line.quantity:0,-line.quantity,order);
  await client.query('UPDATE orders SET status=$2 WHERE id=$1',[order,paid?'paid':'cancelled']);
  if(paid) {
    await client.query('INSERT INTO shipments(order_id,seller_id) SELECT DISTINCT order_id,seller_id FROM order_items WHERE order_id=$1',[order]);
    await queueOrderEmail(client,order,'payment:'+order,'Payment confirmed');
  }
}
export async function expireOrders() {
  const rows=(await pool.query("SELECT o.id FROM orders o JOIN payments p ON p.order_id=o.id WHERE o.status='pending' AND p.status='pending' AND expires_at<=now() ORDER BY expires_at LIMIT 100")).rows;
  for(const {id} of rows) await transaction(async client=>{
    const locked=await client.query("SELECT o.id FROM orders o JOIN payments p ON p.order_id=o.id WHERE o.id=$1 AND o.status='pending' AND p.status='pending' AND expires_at<=now() FOR UPDATE OF o SKIP LOCKED",[id]);
    if(!locked.rowCount) return;
    await closeOrder(client,id,false);
    await client.query("UPDATE payments SET status='cancelled',updated_at=now() WHERE order_id=$1",[id]);
  });
}
const event=z.object({id:key,payment:uuid,outcome});
function verifySignature(body:unknown,signature:string|undefined,secret:string|undefined) {
  if(!signature || !/^[a-f\d]{64}$/.test(signature)) return false;
  if(!secret || secret.length<32) throw new Error('Payment secret is missing');
  const expected=createHmac('sha256',secret).update(JSON.stringify(body)).digest();
  return timingSafeEqual(Buffer.from(signature,'hex'),expected);
}
async function resolvePayment(input:z.infer<typeof event>,user?:string) {
  return transaction(async client=>{
    const order=(await client.query(`SELECT o.id,o.status,o.expires_at<=now() AS expired,p.status AS payment_status FROM orders o JOIN payments p ON p.order_id=o.id
      WHERE p.id=$1 AND ($2::uuid IS NULL OR o.user_id=$2) FOR UPDATE OF o`,[input.payment,user])).rows[0];
    if(!order) throw missing();
    const inserted=await client.query('INSERT INTO payment_events(id,payment_id,outcome) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id',[input.id,input.payment,input.outcome]);
    if(!inserted.rowCount) {
      const prior=(await client.query('SELECT payment_id,outcome FROM payment_events WHERE id=$1',[input.id])).rows[0];
      if(prior.payment_id!==input.payment || prior.outcome!==input.outcome) throw conflict('Event ID was already used.');
      return {status:order.payment_status,duplicate:true};
    }
    if(order.status!=='pending') return {status:order.payment_status,ignored:true};
    if(order.payment_status!=='pending') throw conflict('Payment and order require reconciliation.');
    const paid=!order.expired && input.outcome==='success';
    const state=paid?'succeeded': input.outcome==='failure'&&!order.expired?'failed':'cancelled';
    await closeOrder(client,order.id,paid);
    await client.query('UPDATE payments SET status=$2,updated_at=now() WHERE order_id=$1',[order.id,state]);
    return {status:state};
  });
}
commerce.post('/payments/webhook',async(req,res)=>{
  const input=event.parse(req.body);
  if(!verifySignature(req.body,req.header('X-MarketSphere-Signature'),process.env.PAYMENT_SECRET)) throw new Problem(401,'INVALID_SIGNATURE','The payment event could not be verified.');
  res.json(await resolvePayment(input));
});
commerce.post('/orders/:id/reconcile-payment',authorize('admin'),async(req,res)=>{
  const id=uuid.parse(req.params.id);
  const result=await transaction(async client=>{
    const order=(await client.query(`SELECT o.status,p.status AS payment_status FROM orders o JOIN payments p ON p.order_id=o.id
      WHERE o.id=$1 FOR UPDATE OF o`,[id])).rows[0];
    if(!order) throw missing();
    if(order.payment_status!=='succeeded'||order.status==='cancelled') throw conflict('Payment and order require manual review.');
    if(order.status!=='pending') return {changed:false,status:order.status};
    const invalid=(await client.query(`SELECT 1 FROM order_items i WHERE i.order_id=$1 AND (
      NOT EXISTS(SELECT 1 FROM movements m WHERE m.variant_id=i.variant_id AND m.warehouse_id=i.warehouse_id
        AND m.reference=$1::text AND m.operation='reserve' AND m.reserved_delta=i.quantity)
      OR EXISTS(SELECT 1 FROM movements m WHERE m.variant_id=i.variant_id AND m.warehouse_id=i.warehouse_id
        AND m.reference=$1::text AND m.operation IN ('release','consume'))) LIMIT 1`,[id])).rowCount;
    if(invalid) throw conflict('The order reservation requires manual review.');
    await closeOrder(client,id,true);
    await client.query('INSERT INTO payment_reconciliations(order_id,actor) VALUES($1,$2)',[id,req.account!.id]);
    return {changed:true,status:'paid'};
  });
  res.json(result);
});
commerce.post('/orders/:id/payment',customer,async(req,res)=>{
  const id=uuid.parse(req.params.id), result=outcome.parse(req.body?.outcome);
  const payment=(await pool.query('SELECT p.id FROM payments p JOIN orders o ON o.id=p.order_id WHERE o.id=$1 AND o.user_id=$2',[id,req.account!.id])).rows[0];
  if(!payment) throw missing();
  res.json(await resolvePayment({id:req.header('Idempotency-Key')?key.parse(req.header('Idempotency-Key')):randomUUID(),payment:payment.id,outcome:result},req.account!.id));
});
commerce.get('/orders',authorize(),async(req,res)=>{
  const {id,role}=req.account!;
  const rows=(await pool.query(`SELECT o.id,o.number,o.status,o.created_at,
    CASE WHEN $2='seller' THEN (SELECT sum(quantity*price-discount)::int FROM order_items WHERE order_id=o.id AND seller_id=$1) ELSE o.total END AS total,
    p.status AS payment_status FROM orders o JOIN payments p ON p.order_id=o.id
    WHERE ($2 IN ('admin','support','warehouse') OR ($2='customer' AND o.user_id=$1) OR
      ($2='seller' AND EXISTS(SELECT 1 FROM order_items WHERE order_id=o.id AND seller_id=$1))) ORDER BY o.number DESC LIMIT 100`,[id,role])).rows;
  res.json(rows);
});
commerce.get('/orders/:id',authorize(),async(req,res)=>{
  const order=uuid.parse(req.params.id), {id,role}=req.account!;
  const row=(await pool.query(`SELECT o.*,p.status AS payment_status FROM orders o JOIN payments p ON p.order_id=o.id
    WHERE o.id=$1 AND ($3 IN ('admin','support','warehouse') OR ($3='customer' AND o.user_id=$2) OR
    ($3='seller' AND EXISTS(SELECT 1 FROM order_items WHERE order_id=o.id AND seller_id=$2)))`,[order,id,role])).rows[0];
  if(!row) throw missing();
  const [items,shipments]=await Promise.all([
    pool.query('SELECT i.*,r.id AS return_id,r.status AS return_status FROM order_items i LEFT JOIN returns r ON r.item_id=i.id WHERE i.order_id=$1 AND ($3<>\'seller\' OR i.seller_id=$2) ORDER BY i.id',[order,id,role]),
    pool.query("SELECT s.*,COALESCE((SELECT jsonb_agg(to_jsonb(e) ORDER BY created_at) FROM shipment_events e WHERE tracking=s.tracking),'[]') events FROM shipments s WHERE order_id=$1 AND ($3<>'seller' OR seller_id=$2)",[order,id,role])
  ]);
  if(role==='seller') {
    const subtotal=items.rows.reduce((sum,line)=>sum+line.price*line.quantity,0);
    const discount=items.rows.reduce((sum,line)=>sum+line.discount,0);
    res.json({id:row.id,number:row.number,created_at:row.created_at,status:row.status,payment_status:row.payment_status,subtotal,discount,total:subtotal-discount,items:items.rows,shipments:shipments.rows});
    return;
  }
  res.json({...publicOrder(row),items:items.rows,shipments:shipments.rows});
});
const steps=['picking','packed','dispatched','delivered'] as const;
type ShipmentStatus=typeof steps[number];
commerce.patch('/shipments/:tracking',authorize('seller','warehouse','admin'),async(req,res)=>{
  const tracking=uuid.parse(req.params.tracking), next=z.enum(steps).parse(req.body?.status);
  const actor=req.account!;
  const updated=await transaction(client=>advanceShipment(client,tracking,next,actor.role==='seller'?actor.id:undefined));
  res.json(updated);
});
async function advanceShipment(client:pg.PoolClient,tracking:string,next:ShipmentStatus,seller?:string) {
    const shipment=(await client.query('SELECT * FROM shipments WHERE tracking=$1 AND ($2::uuid IS NULL OR seller_id=$2)',[tracking,seller])).rows[0];
    if(!shipment) throw missing();
    await client.query('SELECT id FROM orders WHERE id=$1 FOR UPDATE',[shipment.order_id]);
    const current=(await client.query('SELECT * FROM shipments WHERE tracking=$1 FOR UPDATE',[tracking])).rows[0];
    if(current.status===next) return current;
    if(steps.indexOf(next)!==steps.indexOf(current.status)+1) throw conflict('Shipment steps must be completed in order.');
    const result=await client.query('UPDATE shipments SET status=$1,updated_at=now() WHERE tracking=$2 RETURNING *',[next,tracking]);
    await client.query('INSERT INTO shipment_events(tracking,status) VALUES($1,$2) ON CONFLICT DO NOTHING',[tracking,next]);
    if(next==='dispatched'||next==='delivered') await queueOrderEmail(client,shipment.order_id,'shipping:'+tracking+':'+next,'Shipment '+next);
    await client.query(`UPDATE orders SET status=(SELECT CASE WHEN bool_and(status='delivered') THEN 'delivered'
       WHEN bool_and(status IN ('dispatched','delivered')) THEN 'shipped' WHEN bool_or(status IN ('dispatched','delivered')) THEN 'partially_shipped'
       ELSE 'paid' END FROM shipments WHERE order_id=$1) WHERE id=$1`,[shipment.order_id]);
    return result.rows[0];
}
const carrierEvent=z.object({id:key,tracking:uuid,status:z.enum(['packed','dispatched','delivered'])});
commerce.post('/shipping/webhook',async(req,res)=>{
  const input=carrierEvent.parse(req.body);
  if(!verifySignature(req.body,req.header('X-MarketSphere-Signature'),process.env.SHIPPING_SECRET)) throw new Problem(401,'INVALID_SIGNATURE','The shipping event could not be verified.');
  const result=await transaction(async client=>{
    const shipment=await client.query('SELECT tracking FROM shipments WHERE tracking=$1',[input.tracking]);
    if(!shipment.rowCount) throw missing();
    const insert=await client.query('INSERT INTO carrier_callbacks(id,tracking,status) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id',[input.id,input.tracking,input.status]);
    if(insert.rowCount) return {queued:true};
    const prior=(await client.query('SELECT tracking,status FROM carrier_callbacks WHERE id=$1',[input.id])).rows[0];
    if(prior.tracking!==input.tracking||prior.status!==input.status) throw conflict('Event ID was already used.');
    return {queued:false,duplicate:true};
  });
  res.status(result.queued?202:200).json(result);
});
export async function processCarrierCallbacks() {
  const rows=(await pool.query(`SELECT id FROM carrier_callbacks WHERE processed_at IS NULL AND attempts<5 AND next_attempt<=now() ORDER BY queued_at,id LIMIT 50`)).rows;
  for(const {id} of rows) {
    await transaction(async client=>{
      const event=(await client.query(`SELECT * FROM carrier_callbacks WHERE id=$1 AND processed_at IS NULL AND attempts<5 AND next_attempt<=now() FOR UPDATE SKIP LOCKED`,[id])).rows[0];
      if(!event) return;
      try {
        await advanceShipment(client,event.tracking,event.status);
        await client.query('UPDATE carrier_callbacks SET processed_at=now(),attempts=attempts+1,last_error=NULL WHERE id=$1',[id]);
      }catch(error){
        if(!(error instanceof Problem)) throw error;
        await client.query(`UPDATE carrier_callbacks SET attempts=attempts+1,last_error=$2,next_attempt=now()+interval '30 seconds'*(attempts+1) WHERE id=$1`,[id,error.code]);
      }
    });
  }
}
