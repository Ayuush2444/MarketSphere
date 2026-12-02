import {createHmac,randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {afterAll,afterEach,describe,expect,test} from 'vitest';
import request from 'supertest';
import {app} from '../src/app.js';
import {pool} from '../src/db.js';
import {distributeDiscount,expireOrders,processCarrierCallbacks} from '../src/commerce.js';
import {sendPendingEmail} from '../src/integrations.js';

type Agent=ReturnType<typeof request.agent>;
const secret='MarketSphere synthetic test password!';
async function customer():Promise<Agent> {
  const agent=request.agent(app);
  const email=randomUUID()+'@marketsphere.test';
  await agent.post('/api/v1/auth/register').send({name:'Assessment customer',email,password:secret}).expect(201);
  await agent.post('/api/v1/auth/login').send({email,password:secret}).expect(200);
  return agent;
}
async function demo(role:string):Promise<Agent> {
  const credentials=JSON.parse(await readFile(new URL('../../../.data/demo-accounts.json',import.meta.url),'utf8'));
  const agent=request.agent(app);
  await agent.post('/api/v1/auth/login').send({email:role+'@marketsphere.test',password:credentials[role]}).expect(200);
  return agent;
}
async function address(agent:Agent) {
  return (await agent.post('/api/v1/addresses').send({label:'Office',recipient:'Synthetic Customer',street:'1 Example Street',city:'Sample City',postal_code:'12345'}).expect(201)).body.id;
}
async function testVariant() {
  const seller=(await pool.query("SELECT user_id FROM sellers WHERE store='The Fieldwork Store'")).rows[0].user_id;
  const product=(await pool.query("INSERT INTO products(seller_id,title,description,category,brand,status) VALUES($1,'Assessment chair','Test inventory fixture','Testing','Assessment','active') RETURNING id",[seller])).rows[0].id;
  const variant=(await pool.query("INSERT INTO variants(product_id,sku,label,price) VALUES($1,$2,'Sample limit',2000) RETURNING id",[product,'TEST-'+randomUUID()])).rows[0].id;
  await pool.query("INSERT INTO stock VALUES($1,'central',1,0)",[variant]);
  await pool.query("INSERT INTO movements(variant_id,warehouse_id,operation,delta,reference) VALUES($1,'central','opening',1,'assessment')",[variant]);
  return variant as string;
}
afterAll(async()=>{await pool.end();});
afterEach(async()=>{
  await pool.query("UPDATE products SET status='archived' WHERE brand='Assessment' AND title='Assessment chair'");
});
function signed(body:unknown,secret:string|undefined){
  return createHmac('sha256',secret!).update(JSON.stringify(body)).digest('hex');
}
describe('money',()=>{
  test('allocates exact cents across operational lines',()=>expect(distributeDiscount([{price:1,quantity:1},{price:1,quantity:2},{price:1,quantity:3}],5)).toEqual([0,2,3]));
  test('zero eligible lines have no allocation',()=>expect(distributeDiscount([],0)).toEqual([]));
});
describe('HTTP and authorization',()=>{
  test('health and ready endpoints',async()=>{
    await request(app).get('/health').expect(200);
    await request(app).get('/ready').expect(200);
  });
  test('catalog pagination and product details',async()=>{
    const response=await request(app).get('/api/v1/products?q=headphones&limit=2').expect(200);
    expect(response.body.items[0].title).toBe('Studio Headphones');
    await request(app).get('/api/v1/products/'+response.body.items[0].id).expect(200);
    await request(app).get('/api/v1/products?page=-1').expect(400);
  });
  test('protected endpoint and cross-origin checks use safe errors',async()=>{
    const response=await request(app).get('/api/v1/admin/sellers').expect(401);
    expect(response.body.error.requestId).toBeTruthy();
    const agent=await customer();
    await agent.get('/api/v1/admin/sellers').expect(403);
    await request(app).post('/api/v1/auth/logout').set('Origin','https://example.test').expect(403);
    await request(app).get('/nonexistent').expect(404);
  });
  test('rotates and revokes sessions',async()=>{
    const agent=await customer();
    await agent.post('/api/v1/auth/refresh').expect(204);
    await agent.get('/api/v1/auth/me').expect(200);
    await agent.post('/api/v1/auth/logout').expect(204);
    await agent.get('/api/v1/auth/me').expect(401);
  });
  test('admin analytics read live records',async()=>{
    const admin=await demo('admin');
    const response=await admin.get('/api/v1/admin/analytics').expect(200);
    expect(response.body.series).toHaveLength(7);
    expect(response.body.summary.sellers).toBeGreaterThan(0);
  });
  test('seller can create and change owned products and variants',async()=>{
    const seller=await demo('seller');
    const input={title:'Synthetic lamp',description:'Assessment fixture',category:'Testing',brand:'Assessment',status:'draft',variants:[{sku:randomUUID(),label:'Sample',price:1000}]};
    const created=await seller.post('/api/v1/seller/products').send(input).expect(201);
    const product='/api/v1/seller/products/'+created.body.id;
    expect((await seller.patch(product).send({title:'Updated synthetic lamp'}).expect(200)).body.status).toBe('draft');
    const variant=await seller.post(product+'/variants').send({sku:randomUUID(),label:'Second',price:2000}).expect(201);
    expect((await seller.patch(product+'/variants/'+variant.body.id).send({price:2300}).expect(200)).body.price).toBe(2300);
    await seller.get('/api/v1/seller/products').expect(200);
    const asset=await readFile(new URL('../../web/public/products/1.jpg',import.meta.url));
    await seller.put(product+'/image').send({data:Buffer.from('not an image').toString('base64')}).expect(400);
    const uploaded=await seller.put(product+'/image').send({data:asset.toString('base64')}).expect(200);
    expect(uploaded.body.image_url).toBe('/gateway/media/'+created.body.id);
    const media='/api/v1/media/'+created.body.id;
    await request(app).get(media).expect(404);
    await seller.patch(product).send({status:'active'}).expect(200);
    await request(app).get(media).expect('Content-Type',/image\/jpeg/).expect(200);
    await seller.delete(product+'/image').expect(204);
    await request(app).get(media).expect(404);
    await seller.patch(product).send({status:'archived'}).expect(200);
  });
});
describe('commerce transactions',()=>{
  test('one order creates isolated seller fulfillment for two seeded stores',async()=>{
    const [buyer,seller,other,warehouse]=await Promise.all([customer(),demo('seller'),demo('seller2'),demo('warehouse')]);
    const location=await address(buyer);
    const variants=(await pool.query("SELECT id FROM variants WHERE sku IN ('MS-DEMO-1','MS-DEMO-3') ORDER BY sku")).rows;
    expect(variants).toHaveLength(2);
    for(const variant of variants) await buyer.put('/api/v1/cart/'+variant.id).send({quantity:1}).expect(204);
    const checkedOut=await buyer.post('/api/v1/checkout').set('Idempotency-Key',randomUUID()).send({address:location,method:'standard',coupon:'WELCOME10'}).expect(201);
    const route='/api/v1/orders/'+checkedOut.body.id;
    await buyer.post(route+'/payment').send({outcome:'success'}).expect(200);
    const full=(await buyer.get(route).expect(200)).body;
    expect(full.shipments).toHaveLength(2);
    for(const [index,merchant] of [seller,other].entries()){
      const own=(await merchant.get(route).expect(200)).body;
      expect(own.items).toHaveLength(1);
      expect(own.shipments).toHaveLength(1);
      expect(own.items[0].variant_id).toBe(variants[index].id);
      expect(own).not.toHaveProperty('address');
    }
    const shipment='/api/v1/shipments/'+full.shipments[0].tracking;
    for(const status of ['packed','dispatched']) await warehouse.patch(shipment).send({status}).expect(200);
    expect((await buyer.get(route).expect(200)).body.status).toBe('partially_shipped');
  });
  test('concurrent checkout, replay, ownership, fulfillment, return and refund',async()=>{
    const [a,b,support,warehouse]=await Promise.all([customer(),customer(),demo('support'),demo('warehouse')]);
    const [aAddress,bAddress,variant]=await Promise.all([address(a),address(b),testVariant()]);
    await Promise.all([a,b].map(agent=>agent.put('/api/v1/cart/'+variant).send({quantity:1}).expect(204)));
    const checkout=(agent:Agent,address:string,key:string)=>agent.post('/api/v1/checkout').set('Idempotency-Key',key).send({address,method:'standard'});
    const keys=[randomUUID(),randomUUID()];
    const results=await Promise.all([checkout(a,aAddress,keys[0]),checkout(b,bAddress,keys[1])]);
    expect(results.map(r=>r.status).sort()).toEqual([201,409]);
    const index=results.findIndex(r=>r.status===201);
    const winner=[a,b][index], loser=[b,a][index];
    const id=results[index].body.id;
    expect((await checkout(winner,[aAddress,bAddress][index],keys[index]).expect(200)).body.id).toBe(id);
    await loser.get('/api/v1/orders/'+id).expect(404);
    const event=randomUUID();
    await winner.post('/api/v1/orders/'+id+'/payment').set('Idempotency-Key',event).send({outcome:'success'}).expect(200);
    const duplicate=await winner.post('/api/v1/orders/'+id+'/payment').set('Idempotency-Key',event).send({outcome:'success'}).expect(200);
    expect(duplicate.body.duplicate).toBe(true);
    const order=(await winner.get('/api/v1/orders/'+id).expect(200)).body;
    const payment=(await pool.query('SELECT id FROM payments WHERE order_id=$1',[id])).rows[0].id;
    const callback={id:randomUUID(),payment,outcome:'success'};
    await request(app).post('/api/v1/payments/webhook').send(callback).expect(401);
    await request(app).post('/api/v1/payments/webhook').set('X-MarketSphere-Signature',signed(callback,process.env.PAYMENT_SECRET)).send(callback).expect(200);
    expect((await request(app).post('/api/v1/payments/webhook').set('X-MarketSphere-Signature',signed(callback,process.env.PAYMENT_SECRET)).send(callback).expect(200)).body.duplicate).toBe(true);
    const tracking=order.shipments[0].tracking;
    await warehouse.patch('/api/v1/shipments/'+tracking).send({status:'delivered'}).expect(409);
    for(const status of ['packed','dispatched','delivered']) await warehouse.patch('/api/v1/shipments/'+tracking).send({status}).expect(200);
    const input={item_id:order.items[0].id,quantity:1,reason:'Synthetic return'};
    await loser.post('/api/v1/returns').send(input).expect(409);
    const returned=(await winner.post('/api/v1/returns').send(input).expect(201)).body.id;
    await winner.post('/api/v1/returns').send(input).expect(409);
    await support.patch('/api/v1/returns/'+returned).send({status:'refunded'}).expect(409);
    for(const status of ['approved','received','refunded','refunded']) await support.patch('/api/v1/returns/'+returned).send({status}).expect(200);
    const refund=await pool.query('SELECT amount FROM refunds WHERE return_id=$1',[returned]);
    expect(refund.rows).toEqual([{amount:2000}]);
    for(let i=0;i<2;i++) await sendPendingEmail();
    const inbox=(await winner.get('/api/v1/account/email').expect(200)).body;
    expect(inbox.map((item:{subject:string})=>item.subject).sort()).toEqual(['Payment confirmed','Refund recorded','Shipment delivered','Shipment dispatched']);
    expect((await loser.get('/api/v1/account/email').expect(200)).body).toEqual([]);
  });
  test('carrier callback retries after an out-of-order delivery',async()=>{
    const [agent,variant,warehouse]=await Promise.all([customer(),testVariant(),demo('warehouse')]);
    const location=await address(agent);
    await agent.put('/api/v1/cart/'+variant).send({quantity:1}).expect(204);
    const order=(await agent.post('/api/v1/checkout').set('Idempotency-Key',randomUUID()).send({address:location,method:'express'}).expect(201)).body;
    await agent.post('/api/v1/orders/'+order.id+'/payment').send({outcome:'success'}).expect(200);
    const tracking=(await agent.get('/api/v1/orders/'+order.id).expect(200)).body.shipments[0].tracking;
    const event={id:randomUUID(),tracking,status:'delivered'};
    const deliver=()=>request(app).post('/api/v1/shipping/webhook').set('X-MarketSphere-Signature',signed(event,process.env.SHIPPING_SECRET)).send(event);
    await deliver().expect(202);
    await processCarrierCallbacks();
    expect((await pool.query('SELECT attempts,last_error FROM carrier_callbacks WHERE id=$1',[event.id])).rows[0]).toEqual({attempts:1,last_error:'CONFLICT'});
    for(const status of ['packed','dispatched']) await warehouse.patch('/api/v1/shipments/'+tracking).send({status}).expect(200);
    await pool.query('UPDATE carrier_callbacks SET next_attempt=now() WHERE id=$1',[event.id]);
    await processCarrierCallbacks();
    await deliver().expect(200);
    expect((await agent.get('/api/v1/orders/'+order.id).expect(200)).body.status).toBe('delivered');
    expect((await pool.query('SELECT attempts,last_error FROM carrier_callbacks WHERE id=$1',[event.id])).rows[0]).toEqual({attempts:2,last_error:null});
  });
  test('payment failure and reservation expiry release stock',async()=>{
    const [agent,variant]=await Promise.all([customer(),testVariant()]);
    const location=await address(agent);
    for(const outcome of ['failure','expiry']) {
      await agent.put('/api/v1/cart/'+variant).send({quantity:1}).expect(204);
      const order=(await agent.post('/api/v1/checkout').set('Idempotency-Key',randomUUID()).send({address:location,method:'express',coupon:''}).expect(201)).body;
      if(outcome==='failure') await agent.post('/api/v1/orders/'+order.id+'/payment').send({outcome}).expect(200);
      else {
        await pool.query("UPDATE orders SET expires_at=now() WHERE id=$1",[order.id]);
        await expireOrders();
      }
      const stock=(await pool.query("SELECT on_hand,reserved FROM stock WHERE variant_id=$1 AND warehouse_id='central'",[variant])).rows[0];
      expect(stock).toEqual({on_hand:1,reserved:0});
      expect((await agent.get('/api/v1/orders/'+order.id).expect(200)).body.status).toBe('cancelled');
    }
  });
  test('admin restores stale stock from the ledger and records the correction',async()=>{
    const [admin,agent,variant]=await Promise.all([demo('admin'),customer(),testVariant()]);
    await pool.query("UPDATE stock SET on_hand=0 WHERE variant_id=$1 AND warehouse_id='central'",[variant]);
    const data={variant_id:variant,warehouse_id:'central'};
    await agent.post('/api/v1/inventory/reconcile').send(data).expect(403);
    expect((await admin.post('/api/v1/inventory/reconcile').send(data).expect(200)).body).toEqual({changed:true,on_hand:1,reserved:0});
    expect((await admin.post('/api/v1/inventory/reconcile').send(data).expect(200)).body.changed).toBe(false);
    expect((await pool.query('SELECT previous_on_hand,corrected_on_hand FROM stock_reconciliations WHERE variant_id=$1',[variant])).rows).toEqual([{previous_on_hand:0,corrected_on_hand:1}]);
  });
  test('admin reconciles a successful payment with an intact pending order',async()=>{
    const [admin,agent,variant]=await Promise.all([demo('admin'),customer(),testVariant()]);
    const location=await address(agent);
    await agent.put('/api/v1/cart/'+variant).send({quantity:1}).expect(204);
    const id=(await agent.post('/api/v1/checkout').set('Idempotency-Key',randomUUID()).send({address:location,method:'standard'}).expect(201)).body.id;
    const endpoint='/api/v1/orders/'+id+'/reconcile-payment';
    await admin.post(endpoint).expect(409);
    await pool.query("UPDATE payments SET status='succeeded' WHERE order_id=$1",[id]);
    await agent.post(endpoint).expect(403);
    expect((await admin.post(endpoint).expect(200)).body).toEqual({changed:true,status:'paid'});
    expect((await admin.post(endpoint).expect(200)).body).toEqual({changed:false,status:'paid'});
    const order=(await agent.get('/api/v1/orders/'+id).expect(200)).body;
    expect(order.shipments).toHaveLength(1);
    expect((await pool.query('SELECT count(*)::int count FROM payment_reconciliations WHERE order_id=$1',[id])).rows[0].count).toBe(1);
  });
});
