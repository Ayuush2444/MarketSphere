import { randomBytes } from 'node:crypto';
import { writeFile,readFile,rename } from 'node:fs/promises';
import { hashPassword } from './auth.js';
import { pool,transaction } from './db.js';

const accountFile = new URL('../../../.data/demo-accounts.json',import.meta.url);
const accounts = [
  ['admin','admin'],['seller','seller'],['seller2','seller'],['customer','customer'],
  ['warehouse','warehouse'],['support','support']
] as const;
let credentials: Record<string,string>;
try {
  credentials = JSON.parse(await readFile(accountFile,'utf8'));
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  credentials = {};
}
const missing=accounts.filter(([account])=>!credentials[account]);
if(missing.length) {
  for(const [account] of missing) credentials[account]=randomBytes(18).toString('base64url');
  const temporary=new URL('../../../.data/demo-accounts.'+process.pid+'.json',import.meta.url);
  await writeFile(temporary,JSON.stringify(credentials,null,2),{flag:'wx',mode:0o600});
  await rename(temporary,accountFile);
}
const products = [
  ['Studio Headphones','Electronics','Fieldwork Audio',12900,'Wireless over-ear headphones with a balanced sound profile and soft woven cushions.'],
  ['Everyday Carryall','Travel','Northline',6800,'A structured carryall in recycled canvas with a padded internal laptop sleeve.'],
  ['Arc Desk Lamp','Home','Morrow',9400,'An adjustable matte aluminum lamp for focused evening work.'],
  ['Trail Bottle','Outdoors','Northline',3200,'A double-wall stainless bottle with a leak-resistant cap.'],
  ['Enamel Brew Set','Home','Morrow',4900,'A compact enamel pour-over set with a matching steel kettle.'],
  ['Compact Speaker','Electronics','Fieldwork Audio',7900,'A portable Bluetooth speaker with tactile controls and a woven grille.']
] as const;
try {
  const hashes = await Promise.all(accounts.map(([account]) => hashPassword(credentials[account])));
  await transaction(async client => {
    const ids: Record<string,string> = {};
    for(const [index,[name,role]] of accounts.entries()) {
      const account = await client.query('INSERT INTO users(email,name,role,password_hash) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING RETURNING id',
        [name+'@marketsphere.test','Demo '+name,role,hashes[index]]);
      ids[name] = account.rows[0]?.id ?? (await client.query('SELECT id FROM users WHERE email=$1',[name+'@marketsphere.test'])).rows[0].id;
    }
    await client.query("INSERT INTO sellers VALUES($1,'The Fieldwork Store','Fieldwork Trading','seller@marketsphere.test','active',1000) ON CONFLICT DO NOTHING",[ids.seller]);
    await client.query("INSERT INTO sellers VALUES($1,'Morrow Supply','Morrow Goods','seller2@marketsphere.test','active',1250) ON CONFLICT DO NOTHING",[ids.seller2]);
    await client.query("INSERT INTO warehouses VALUES('central','Central warehouse','Aisle A'),('west','West warehouse','Aisle B') ON CONFLICT DO NOTHING");
    for(const [index,[title,category,brand,price,description]] of products.entries()) {
      const sku = 'MS-DEMO-'+String(index+1);
      const existing=(await client.query('SELECT product_id FROM variants WHERE sku=$1',[sku])).rows[0];
      const seller=brand==='Morrow'?ids.seller2:ids.seller;
      if(existing) {
        if(seller===ids.seller2) await client.query('UPDATE products SET seller_id=$2 WHERE id=$1 AND seller_id=$3 AND title=$4 AND brand=$5',
          [existing.product_id,seller,ids.seller,title,brand]);
        continue;
      }
      const product = await client.query('INSERT INTO products(seller_id,title,description,category,brand,image_url) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',
        [seller,title,description,category,brand,'/products/'+String(index+1)+'.jpg']);
      const variant = await client.query("INSERT INTO variants(product_id,sku,label,price) VALUES($1,$2,'Standard',$3) RETURNING id",[product.rows[0].id,sku,price]);
      await client.query("INSERT INTO stock VALUES($1,'central',35,0),($1,'west',15,0)",[variant.rows[0].id]);
      await client.query("INSERT INTO movements(variant_id,warehouse_id,operation,delta,reference) VALUES($1,'central','opening',35,'demo'),($1,'west','opening',15,'demo')",[variant.rows[0].id]);
    }
    await client.query("INSERT INTO coupons VALUES('WELCOME10',NULL,'percent',10,now()+interval '1 year',100,2500) ON CONFLICT DO NOTHING");
  });
  console.log('Synthetic accounts and catalog seeded. Passwords are in .data/demo-accounts.json.');
} finally { await pool.end(); }
