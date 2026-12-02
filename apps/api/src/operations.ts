import { Router } from 'express';
import {z} from 'zod';
import {pool,transaction} from './db.js';
import {authorize} from './auth.js';
import {movement} from './commerce.js';
import {queueOrderEmail} from './integrations.js';
import {conflict,key,missing,quantity,text,uuid} from './http.js';

export const operations=Router();
const admin=authorize('admin');
const staff=authorize('support','admin');
const long=z.string().trim().min(3).max(4000);

operations.get('/admin/sellers',admin,async(_req,res)=>{
  res.json((await pool.query('SELECT * FROM sellers ORDER BY store LIMIT 100')).rows);
});
operations.patch('/admin/sellers/:id',admin,async(req,res)=>{
  const id=uuid.parse(req.params.id);
  const d=z.object({status:z.enum(['pending','active','rejected','suspended']).optional(),commission_bps:z.number().int().min(0).max(10000).optional()}).parse(req.body);
  const result=await pool.query('UPDATE sellers SET status=COALESCE($2,status),commission_bps=COALESCE($3,commission_bps) WHERE user_id=$1 RETURNING *',[id,d.status,d.commission_bps]);
  if(!result.rowCount) throw missing();
  res.json(result.rows[0]);
});
operations.get('/warehouses',authorize('warehouse','admin','seller'),async(_req,res)=>{
  res.json((await pool.query('SELECT * FROM warehouses ORDER BY name')).rows);
});
operations.get('/inventory',authorize('warehouse','admin','seller'),async(req,res)=>{
  const actor=req.account!;
  res.json((await pool.query(`SELECT st.*,w.name AS warehouse,v.sku,p.title,st.on_hand-st.reserved AS available,
    st.on_hand-st.reserved<5 AS low_stock FROM stock st JOIN warehouses w ON w.id=st.warehouse_id
    JOIN variants v ON v.id=st.variant_id JOIN products p ON p.id=v.product_id WHERE ($1<>'seller' OR p.seller_id=$2)
    ORDER BY p.title,w.name LIMIT 100`,[actor.role,actor.id])).rows);
});
operations.get('/inventory/:variant/history',authorize('warehouse','admin','seller'),async(req,res)=>{
  const actor=req.account!;
  res.json((await pool.query(`SELECT m.* FROM movements m JOIN variants v ON v.id=m.variant_id JOIN products p ON p.id=v.product_id
    WHERE m.variant_id=$1 AND ($2<>'seller' OR p.seller_id=$3) ORDER BY m.at DESC LIMIT 100`,[uuid.parse(req.params.variant),actor.role,actor.id])).rows);
});
operations.post('/inventory/reconcile',admin,async(req,res)=>{
  const d=z.object({variant_id:uuid,warehouse_id:text}).parse(req.body);
  const result=await transaction(async client=>{
    const stock=(await client.query('SELECT on_hand,reserved FROM stock WHERE variant_id=$1 AND warehouse_id=$2 FOR UPDATE',[d.variant_id,d.warehouse_id])).rows[0];
    if(!stock) throw missing();
    const ledger=(await client.query(`SELECT count(*)::int entries,COALESCE(sum(delta),0)::int on_hand,
      COALESCE(sum(reserved_delta),0)::int reserved FROM movements WHERE variant_id=$1 AND warehouse_id=$2`,[d.variant_id,d.warehouse_id])).rows[0];
    if(!ledger.entries || ledger.reserved<0 || ledger.reserved>ledger.on_hand) throw conflict('The stock ledger requires manual review.');
    if(ledger.reserved===stock.reserved && ledger.on_hand===stock.on_hand) return {changed:false,...stock};
    await client.query('UPDATE stock SET on_hand=$3,reserved=$4 WHERE variant_id=$1 AND warehouse_id=$2',[d.variant_id,d.warehouse_id,ledger.on_hand,ledger.reserved]);
    await client.query(`INSERT INTO stock_reconciliations(variant_id,warehouse_id,actor,previous_on_hand,previous_reserved,corrected_on_hand,corrected_reserved)
      VALUES($1,$2,$3,$4,$5,$6,$7)`,[d.variant_id,d.warehouse_id,req.account!.id,stock.on_hand,stock.reserved,ledger.on_hand,ledger.reserved]);
    return {changed:true,on_hand:ledger.on_hand,reserved:ledger.reserved};
  });
  res.json(result);
});
operations.post('/inventory/movements',authorize('warehouse','admin'),async(req,res)=>{
  const d=z.object({variant_id:uuid,warehouse_id:text,destination:text.optional(),delta:z.number().int().min(-100000).max(100000).refine(n=>n!==0)}).parse(req.body);
  const ref=key.parse(req.header('Idempotency-Key'));
  if(d.destination && (d.destination===d.warehouse_id||d.delta<0)) throw conflict('Transfer must have a positive amount and distinct warehouses.');
  const actor=req.account!.id;
  const moved=await transaction(async client=>{
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['movement:'+ref]);
    const previous=(await client.query('SELECT payload FROM inventory_requests WHERE reference=$1',[ref])).rows[0];
    const payload=JSON.stringify([d.variant_id,d.warehouse_id,d.destination,d.delta]);
    if(previous) {
      if(previous.payload!==payload) throw conflict('Movement key already used for a different request.');
      return false;
    }
    const locations=[d.warehouse_id,...(d.destination?[d.destination]:[])].sort();
    const available=await client.query('SELECT id FROM warehouses WHERE id=ANY($1) AND EXISTS(SELECT 1 FROM variants WHERE id=$2)',[locations,d.variant_id]);
    if(available.rowCount!==locations.length) throw missing();
    for(const warehouse of locations) {
      await client.query('INSERT INTO stock(variant_id,warehouse_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[d.variant_id,warehouse]);
      await client.query('SELECT 1 FROM stock WHERE variant_id=$1 AND warehouse_id=$2 FOR UPDATE',[d.variant_id,warehouse]);
    }
    await movement(client,d,d.destination?'transfer-out':'adjust',d.destination?-d.delta:d.delta,0,ref,actor);
    if(d.destination) await movement(client,{variant_id:d.variant_id,warehouse_id:d.destination},'transfer-in',d.delta,0,ref,actor);
    await client.query('INSERT INTO inventory_requests VALUES($1,$2)',[ref,payload]);
    return true;
  });
  res.status(moved?201:200).json({reference:ref,replayed:!moved});
});
operations.post('/coupons',authorize('admin','seller'),async(req,res)=>{
  const d=z.object({code:z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,30}$/),kind:z.enum(['fixed','percent']),amount:z.number().int().positive().max(1000000),expires_at:z.iso.datetime({offset:true}),max_uses:z.number().int().positive().max(100000),minimum:z.number().int().min(0).max(100000000).default(0)}).parse(req.body);
  const actor=req.account!;
  if ((d.kind==='percent' && d.amount>100) || new Date(d.expires_at)<=new Date()) throw conflict('Coupon value and expiry must be valid.');
  const result=await pool.query(`INSERT INTO coupons SELECT $1,$2,$3,$4,$5,$6,$7 WHERE $2::uuid IS NULL OR EXISTS(SELECT 1 FROM sellers WHERE user_id=$2 AND status='active') RETURNING *`,[d.code,actor.role==='seller'?actor.id:null,d.kind,d.amount,d.expires_at,d.max_uses,d.minimum]);
  if(!result.rowCount) throw conflict('Seller approval is required.');
  res.status(201).json(result.rows[0]);
});
operations.get('/returns',authorize('customer','support','admin'),async(req,res)=>{
  const actor=req.account!;
  res.json((await pool.query(`SELECT r.*,i.title,o.number,f.amount FROM returns r JOIN order_items i ON i.id=r.item_id
    JOIN orders o ON o.id=i.order_id LEFT JOIN refunds f ON f.return_id=r.id WHERE ($1<>'customer' OR o.user_id=$2)
    ORDER BY r.created_at DESC LIMIT 100`,[actor.role,actor.id])).rows);
});
operations.post('/returns',authorize('customer'),async(req,res)=>{
  const d=z.object({item_id:uuid,quantity,reason:long}).parse(req.body);
  const result=await pool.query(`INSERT INTO returns(item_id,quantity,reason) SELECT i.id,$3,$4 FROM order_items i JOIN orders o ON o.id=i.order_id
    JOIN shipments s ON s.order_id=o.id AND s.seller_id=i.seller_id WHERE i.id=$1 AND o.user_id=$2 AND s.status='delivered'
    AND s.updated_at>now()-interval '30 days' AND i.quantity>=$3 RETURNING *`,[d.item_id,req.account!.id,d.quantity,d.reason]);
  if(!result.rowCount) throw conflict('This item is unavailable for return.');
  res.status(201).json(result.rows[0]);
});
operations.patch('/returns/:id',staff,async(req,res)=>{
  const id=uuid.parse(req.params.id);
  const d=z.object({status:z.enum(['approved','rejected','received','refunded']),resolution:text.optional()}).parse(req.body);
  const updated=await transaction(async client=>{
    const row=(await client.query(`SELECT r.*,i.price,i.quantity AS ordered,i.discount,i.id AS item,i.order_id,i.seller_id,i.commission_bps
      FROM returns r JOIN order_items i ON i.id=r.item_id WHERE r.id=$1 FOR UPDATE OF r`,[id])).rows[0];
    if(!row) throw missing();
    if(row.status===d.status) return row;
    const allowed:Record<string,string[]>={requested:['approved','rejected'],approved:['received'],received:['refunded']};
    if(!allowed[row.status]?.includes(d.status)) throw conflict('Invalid return transition.');
    if(d.status==='refunded') {
      const amount=Math.floor((row.price*row.ordered-row.discount)*row.quantity/row.ordered);
      await client.query('SELECT user_id FROM sellers WHERE user_id=$1 FOR UPDATE',[row.seller_id]);
      await client.query('INSERT INTO refunds(return_id,amount) VALUES($1,$2)',[id,amount]);
      await queueOrderEmail(client,row.order_id,'refund:'+id,'Refund recorded');
      if((await client.query('SELECT 1 FROM settlement_entries WHERE item_id=$1',[row.item])).rowCount) {
        const reversal=Math.round((row.price*row.ordered-row.discount)*row.commission_bps/10000)-Math.round((row.price*row.ordered-row.discount-amount)*row.commission_bps/10000);
        await client.query('INSERT INTO settlements(seller_id,gross,commission,refund) VALUES($1,0,$2,$3)',[row.seller_id,-reversal,amount]);
      }
    }
    return (await client.query("UPDATE returns SET status=$2,resolution=COALESCE($3,resolution),tracking=CASE WHEN $2='approved' THEN gen_random_uuid() ELSE tracking END WHERE id=$1 RETURNING *",[id,d.status,d.resolution])).rows[0];
  });
  res.json(updated);
});
operations.get('/tickets',authorize('customer','support','admin'),async(req,res)=>{
  const actor=req.account!;
  res.json((await pool.query('SELECT * FROM tickets WHERE ($1<>\'customer\' OR user_id=$2) ORDER BY created_at DESC LIMIT 100',[actor.role,actor.id])).rows);
});
operations.post('/tickets',authorize('customer'),async(req,res)=>{
  const d=z.object({order_id:uuid.optional(),subject:text,body:long}).parse(req.body);
  const result=await pool.query('INSERT INTO tickets(user_id,order_id,subject,body) SELECT $1,$2,$3,$4 WHERE $2::uuid IS NULL OR EXISTS(SELECT 1 FROM orders WHERE id=$2 AND user_id=$1) RETURNING *',[req.account!.id,d.order_id,d.subject,d.body]);
  if(!result.rowCount) throw missing();
  res.status(201).json(result.rows[0]);
});
operations.patch('/tickets/:id',staff,async(req,res)=>{
  const id=uuid.parse(req.params.id);
  const d=z.object({status:z.enum(['open','investigating','resolved']),note:long}).parse(req.body);
  const ticket=await transaction(async client=>{
    const result=await client.query('UPDATE tickets SET status=$2 WHERE id=$1 RETURNING *',[id,d.status]);
    if(!result.rowCount) throw missing();
    await client.query('INSERT INTO ticket_notes(ticket_id,author_id,body) VALUES($1,$2,$3)',[id,req.account!.id,d.note]);
    return result.rows[0];
  });
  res.json(ticket);
});
operations.get('/tickets/:id/notes',staff,async(req,res)=>{
  res.json((await pool.query('SELECT n.body,n.created_at,u.name FROM ticket_notes n JOIN users u ON u.id=n.author_id WHERE n.ticket_id=$1 ORDER BY n.created_at',[uuid.parse(req.params.id)])).rows);
});
operations.get('/settlements',authorize('seller','admin'),async(req,res)=>{
  const {id,role}=req.account!;
  res.json((await pool.query('SELECT st.*,s.store FROM settlements st JOIN sellers s ON s.user_id=st.seller_id WHERE ($1<>\'seller\' OR st.seller_id=$2) ORDER BY created_at DESC LIMIT 100',[role,id])).rows);
});
operations.post('/settlements',admin,async(req,res)=>{
  const seller=z.object({seller_id:uuid}).parse(req.body).seller_id;
  const result=await transaction(async client=>{
    if(!(await client.query('SELECT user_id FROM sellers WHERE user_id=$1 FOR UPDATE',[seller])).rowCount) throw missing();
    const rows=(await client.query(`SELECT i.id,i.quantity*i.price-i.discount AS gross,
        COALESCE(f.amount,0) AS refund,i.commission_bps FROM order_items i
        JOIN shipments s ON s.order_id=i.order_id AND s.seller_id=i.seller_id
        LEFT JOIN returns r ON r.item_id=i.id LEFT JOIN refunds f ON f.return_id=r.id
        WHERE i.seller_id=$1 AND s.status='delivered' AND NOT EXISTS(SELECT 1 FROM settlement_entries e WHERE e.item_id=i.id)`,[seller])).rows;
    if(!rows.length) throw conflict('No unsettled delivered items.');
    const totals=rows.reduce((t,r)=>({gross:t.gross+r.gross,refund:t.refund+r.refund,commission:t.commission+Math.round((r.gross-r.refund)*r.commission_bps/10000)}),{gross:0,refund:0,commission:0});
    const result=(await client.query('INSERT INTO settlements(seller_id,gross,commission,refund) VALUES($1,$2,$3,$4) RETURNING *',[seller,totals.gross,totals.commission,totals.refund])).rows[0];
    await client.query('INSERT INTO settlement_entries SELECT unnest($1::uuid[]),$2',[rows.map(r=>r.id),result.id]);
    return result;
  });
  res.status(201).json(result);
});
operations.patch('/settlements/:id',admin,async(req,res)=>{
  const result=await pool.query("UPDATE settlements SET status='paid' WHERE id=$1 RETURNING *",[uuid.parse(req.params.id)]);
  if(!result.rowCount) throw missing();
  res.json(result.rows[0]);
});
operations.get('/admin/analytics',admin,async(_req,res)=>{
  const [summary,series,products]=await Promise.all([
    pool.query(`SELECT (SELECT count(*)::int FROM orders) orders,(SELECT count(*)::int FROM users WHERE role='customer') customers,
      (SELECT count(*)::int FROM sellers) sellers,(SELECT count(*)::int FROM sellers WHERE status='pending') pending_sellers,
      (SELECT COALESCE(sum(total),0) FROM orders WHERE status NOT IN ('pending','cancelled')) gmv,
      (SELECT COALESCE(sum(commission),0) FROM settlements) commission,(SELECT COALESCE(sum(amount),0) FROM refunds) refunds,
      (SELECT count(*)::int FROM tickets WHERE status<>'resolved') disputes,
      (SELECT count(*)::int FROM stock WHERE on_hand-reserved<5) low_stock`),
    pool.query(`SELECT to_char(days.day,'Mon DD') AS "day",COALESCE(sum(o.total),0)::bigint sales FROM generate_series(current_date-6,current_date,'1 day'::interval) days(day)
      LEFT JOIN orders o ON o.created_at>=days.day AND o.created_at<days.day+interval '1 day' AND o.status NOT IN ('pending','cancelled') GROUP BY days.day ORDER BY days.day`),
    pool.query(`SELECT i.title,sum(i.quantity)::int units FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.status NOT IN ('pending','cancelled') GROUP BY i.title ORDER BY units DESC LIMIT 5`)
  ]);
  res.json({summary:summary.rows[0],series:series.rows,products:products.rows});
});
