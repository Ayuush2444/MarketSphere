'use client';
import {useState,type FormEvent} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Bar,BarChart,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {Box,LayoutDashboard,LogOut,Package,Settings} from 'lucide-react';
import {api,Fields,money,State,Table,type Account,type Task} from './shared';

type Row=Record<string,any>;
const menus:Record<Account['role'],string[]>={
  customer:['Orders','Returns','Support','Notifications','Profile'],seller:['Store','Catalog','Orders','Inventory','Settlements','Coupons','Profile'],
  warehouse:['Orders','Inventory','Profile'],support:['Support','Returns','Orders','Profile'],
  admin:['Analytics','Sellers','Orders','Inventory','Returns','Support','Settlements','Coupons','Profile']
};
const roleTitle={customer:'My account',seller:'Seller workspace',warehouse:'Warehouse',support:'Support desk',admin:'Marketplace admin'};
const routes:Record<string,string>={Orders:'/orders',Returns:'/returns',Support:'/tickets',Notifications:'/account/email',Store:'/seller/profile',Catalog:'/seller/products',Inventory:'/inventory',Settlements:'/settlements',Sellers:'/admin/sellers',Analytics:'/admin/analytics'};
const options=(values:string[])=>values.map(value=>({value,label:value.replaceAll('_',' ')}));
const badge=(value:string)=><span className="badge">{value.replaceAll('_',' ')}</span>;
export default function Workspace({account,task,logout}:{account:Account;task:Task;logout:()=>Promise<void>}){
  const [tab,setTab]=useState(menus[account.role][0]),[selected,setSelected]=useState(''),[history,setHistory]=useState('');
  const route=routes[tab];
  const query=useQuery({queryKey:[account.id,tab],queryFn:()=>api<Row|Row[]>(route),enabled:!!route});
  const {role}=account, d=query.data, rows=Array.isArray(d)?d:[];
  return <div className="workspace content">
    <aside className="workspace-nav"><div className="workspace-brand"><LayoutDashboard size={19}/><div><strong>{roleTitle[role]}</strong><p>{account.name}</p></div></div>
    <nav aria-label="Account navigation">{menus[role].map(item=><button key={item} aria-current={item===tab?'page':undefined} onClick={()=>{setTab(item);setSelected('');setHistory('');}}>{item==='Profile'?<Settings size={16}/>:item==='Orders'?<Package size={16}/>:<Box size={16}/>} {item}</button>)}</nav>
    <button className="back signout" onClick={logout}><LogOut size={16}/> Sign out</button></aside>
    <section className="workspace-main"><h1>{tab}</h1><State loading={!!route&&query.isLoading} error={query.error}/>
      {tab==='Profile'&&<div className="panel"><p>{account.email}</p><Fields fields={[{key:'name',label:'Display name',value:account.name}]} label="Update profile" onSubmit={d=>task('/auth/me','PATCH',d)}/><button className="back" onClick={()=>task('/auth/refresh','POST')}>Renew session</button></div>}
      {tab==='Analytics'&&d&&!Array.isArray(d)&&<><div className="metrics">{Object.entries(d.summary).map(([key,value])=><div className="panel" key={key}><p>{key.replaceAll('_',' ')}</p><strong>{['gmv','commission','refunds'].includes(key)?money(String(value)):String(value)}</strong></div>)}</div><div className="panel"><h2>Seven-day sales</h2><ResponsiveContainer width="100%" height={270}><BarChart data={d.series.map((row:Row)=>({...row,sales:Number(row.sales)/100}))}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="day"/><YAxis/><Tooltip/><Bar dataKey="sales" fill="#236753" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></div><div className="panel"><h2>Top products</h2><Table columns={['Product','Units']} rows={d.products.map((r:Row)=>[r.title,r.units])}/></div></>}
      {tab==='Sellers'&&d&&<Table columns={['Store','Contact','Status','Manage']} rows={rows.map(r=>[r.store,r.contact,badge(r.status),<details><summary>Edit seller</summary><Fields label="Save seller" fields={[{key:'status',label:'Status',options:options(['pending','active','rejected','suspended']),value:r.status},{key:'commission',label:'Commission basis points',type:'number',value:String(r.commission_bps)}]} onSubmit={d=>task('/admin/sellers/'+r.user_id,'PATCH',{status:d.status,commission_bps:Number(d.commission)})}/></details>])}/>}
      {tab==='Store'&&d&&!Array.isArray(d)&&<div className="panel"><h2>{d.store}</h2><p>{d.business} · {d.contact}</p>{badge(d.status)}<p>Commission {d.commission_bps/100}%</p></div>}
      {tab==='Notifications'&&d&&<Table columns={['Subject','Message','Captured']} rows={rows.map(r=>[r.subject,r.body,new Date(r.captured_at).toLocaleString()])}/>}
      {tab==='Catalog'&&d&&<><div className="panel"><details><summary>Add product</summary><Fields label="Create product" fields={[...['title','description','category','brand','sku','label','price'].map(key=>({key,label:key==='price'?'Price in cents':key==='label'?'Variant label':key,type:key==='price'?'number':key==='description'?'textarea':'text'})),{key:'image_url',label:'Image URL',required:false}]} onSubmit={({sku,label,price,image_url,...p})=>task('/seller/products','POST',{...p,image_url:image_url||null,variants:[{sku,label,price:Number(price)}]})}/></details></div>
      <Table columns={['Product','Category','Status','Manage']} rows={rows.map(r=>[r.title,r.category,badge(r.status),<details><summary>Edit product</summary><Fields label="Update product" fields={[{key:'title',label:'Title',value:r.title},{key:'description',label:'Description',type:'textarea',value:r.description},{key:'status',label:'Status',options:options(['active','draft','archived']),value:r.status}]} onSubmit={d=>task('/seller/products/'+r.id,'PATCH',d)}/>
      <ImageForm id={r.id} uploaded={r.image_url?.startsWith('/gateway/media/')??false} task={task}/>
      <details><summary>Manage variants</summary>
        {r.variants.map((variant:Row)=><Fields key={variant.id} label="Update variant" fields={[{key:'sku',label:'SKU',value:variant.sku},{key:'label',label:'Variant label',value:variant.label},{key:'price',label:'Price in cents',type:'number',value:String(variant.price)}]} onSubmit={d=>task('/seller/products/'+r.id+'/variants/'+variant.id,'PATCH',{...d,price:Number(d.price)})}/>)}
        <Fields label="Add variant" fields={[{key:'sku',label:'SKU'},{key:'label',label:'Variant label'},{key:'price',label:'Price in cents',type:'number'}]} onSubmit={d=>task('/seller/products/'+r.id+'/variants','POST',{...d,price:Number(d.price)})}/>
      </details></details>])}/></>}
      {tab==='Orders'&&d&&<><Table columns={['Order','Date','Status','Total','']} rows={rows.map(r=>['#'+r.number,new Date(r.created_at).toLocaleDateString(),badge(r.status),money(r.total),<button className="back" onClick={()=>setSelected(r.id)}>View order #{r.number}</button>])}/>{selected&&<Order id={selected} account={account} task={task}/>}</>}
      {tab==='Inventory'&&d&&<>{role!=='seller'&&<div className="panel"><details><summary>Adjust or transfer stock</summary><Fields label="Record movement" fields={[{key:'variant_id',label:'Variant',options:[...new Map(rows.map(r=>[r.variant_id,{value:r.variant_id,label:r.title+' · '+r.sku}])).values()]},{key:'warehouse_id',label:'Warehouse ID'},{key:'destination',label:'Destination ID for transfer',required:false},{key:'delta',label:'Quantity change',type:'number'}]} onSubmit={({delta,destination,...d})=>task('/inventory/movements','POST',{...d,delta:Number(delta),destination:destination||undefined},crypto.randomUUID())}/></details></div>}
      <Table columns={['Product','Warehouse','On hand','Reserved','Available','']} rows={rows.map(r=>[r.title+' · '+r.sku,r.warehouse+' ('+r.warehouse_id+')',r.on_hand,r.reserved,r.low_stock?badge(r.available+' low'):r.available,<button className="back" onClick={()=>setHistory(r.variant_id)}>Stock history</button>])}/>{history&&<History route={'/inventory/'+history+'/history'} title="Stock movements" columns={['operation','warehouse_id','delta','reserved_delta','at']}/>}</>}
      {tab==='Returns'&&d&&<Table columns={['Product','Order','Quantity','Status','Refund','Details']} rows={rows.map(r=>[r.title,'#'+r.number,r.quantity,badge(r.status),r.amount==null?'—':money(r.amount),<details><summary>Return details</summary><p>{r.reason}</p>{r.tracking&&<p>Tracking {r.tracking}</p>}{r.resolution&&<p>{r.resolution}</p>}
      {role!=='customer'&&['requested','approved','received'].includes(r.status)&&<Fields label="Update return" fields={[{key:'status',label:'Next status',options:options(({requested:['approved','rejected'],approved:['received'],received:['refunded']} as Record<string,string[]>)[r.status])},{key:'resolution',label:'Resolution',required:false}]} onSubmit={d=>task('/returns/'+r.id,'PATCH',{...d,resolution:d.resolution||undefined})}/>}</details>])}/>}
      {tab==='Support'&&d&&<>{role==='customer'&&<div className="panel"><h2>Open a ticket</h2><Fields label="Send to support" fields={[{key:'subject',label:'Subject'},{key:'body',label:'Describe the issue',type:'textarea'}]} onSubmit={d=>task('/tickets','POST',d)}/></div>}
      <Table columns={['Subject','Status','Details']} rows={rows.map(r=>[r.subject,badge(r.status),<details><summary>View ticket</summary><p>{r.body}</p>{role!=='customer'&&<><Fields label="Save status and note" fields={[{key:'status',label:'Status',options:options(['open','investigating','resolved']),value:r.status},{key:'note',label:'Internal note',type:'textarea'}]} onSubmit={d=>task('/tickets/'+r.id,'PATCH',d)}/><button className="back" onClick={()=>setHistory(r.id)}>Show internal history</button></>}</details>])}/>{history&&<History route={'/tickets/'+history+'/notes'} title="Resolution history" columns={['name','body','created_at']}/>}</>}
      {tab==='Settlements'&&d&&<>{role==='admin'&&<div className="panel"><Fields label="Generate statement" fields={[{key:'seller_id',label:'Seller account ID'}]} onSubmit={d=>task('/settlements','POST',d)}/></div>}
      <Table columns={['Store','Gross','Commission','Refunds','Net','Status']} rows={rows.map(r=>[r.store,money(r.gross),money(r.commission),money(r.refund),money(r.net),r.status==='recorded'&&role==='admin'?<button className="back" onClick={()=>task('/settlements/'+r.id,'PATCH')}>Mark paid</button>:badge(r.status)])}/></>}
      {tab==='Coupons'&&<div className="panel"><Fields label="Create coupon" fields={[{key:'code',label:'Coupon code'},{key:'kind',label:'Discount type',options:options(['percent','fixed'])},{key:'amount',label:'Percent or cents',type:'number'},{key:'expires_at',label:'Expiry',type:'datetime-local'},{key:'max_uses',label:'Maximum uses',type:'number'},{key:'minimum',label:'Minimum subtotal in cents',type:'number'}]} onSubmit={d=>task('/coupons','POST',{...d,amount:Number(d.amount),expires_at:new Date(d.expires_at).toISOString(),max_uses:Number(d.max_uses),minimum:Number(d.minimum)})}/></div>}
    </section>
  </div>;
}
function ImageForm({id,uploaded,task}:{id:string;uploaded:boolean;task:Task}){
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  const route='/seller/products/'+id+'/image';
  async function send(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=event.currentTarget;
    const file=new FormData(form).get('image');
    if(!(file instanceof File)||!file.size||file.size>165000){setError('Choose an image up to 165 KB.');return;}
    setBusy(true);
    setError('');
    try{
      const result=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();
        reader.onerror=reject;
        reader.onload=()=>resolve(String(reader.result).split(',')[1]);
        reader.readAsDataURL(file);
      });
      if(await task(route,'PUT',{data:result})) form.reset();
    }catch{setError('The image could not be read.');}
    finally{setBusy(false);}
  }
  return <form className="fields" onSubmit={send}><label>Product image<input type="file" required name="image" accept="image/jpeg,image/png,image/webp"/></label>
    {error&&<p className="error" role="alert">{error}</p>}
    <button className="button" disabled={busy}>Upload image</button>
    {uploaded&&<button className="back" type="button" onClick={()=>task(route,'DELETE')}>Remove uploaded image</button>}
  </form>;
}
function History({route,title,columns}:{route:string;title:string;columns:string[]}){
  const result=useQuery({queryKey:[route],queryFn:()=>api<Row[]>(route)});
  return <section className="panel"><h2>{title}</h2><State loading={result.isLoading} error={result.error}/>{result.data&&<Table columns={columns.map(c=>c.replaceAll('_',' '))} rows={result.data.map(r=>columns.map(c=>String(r[c]??'')))}/>}</section>;
}
function Order({id,account,task}:{id:string;account:Account;task:Task}){
  const result=useQuery({queryKey:[account.id,'order',id],queryFn:()=>api<Row>('/orders/'+id)});
  const r=result.data;
  return <section className="panel"><State loading={result.isLoading} error={result.error}/>{r&&<><h2>Order #{r.number}</h2><p>{badge(r.status)} {money(r.total)}</p>
    {account.role==='customer'&&r.status==='pending'&&<div className="actions">{['success','failure','cancel'].map(outcome=><button className="button" key={outcome} onClick={()=>task('/orders/'+id+'/payment','POST',{outcome},crypto.randomUUID())}>{outcome==='success'?'Pay with sandbox':outcome==='failure'?'Simulate failure':'Cancel'}</button>)}</div>}
    <Table columns={['Item','Quantity','Price','Return']} rows={r.items.map((i:Row)=>[i.title,i.quantity,money(i.price),i.return_status?badge(i.return_status):account.role==='customer'&&r.shipments.some((s:Row)=>s.seller_id===i.seller_id&&s.status==='delivered')?<details><summary>Request return</summary><Fields label="Submit return" fields={[{key:'quantity',label:'Quantity',type:'number',value:'1'},{key:'reason',label:'Reason',type:'textarea'}]} onSubmit={d=>task('/returns','POST',{item_id:i.id,quantity:Number(d.quantity),reason:d.reason})}/></details>:'—'])}/>
    <h3>Shipments</h3>{r.shipments.map((s:Row)=><div className="shipment" key={s.tracking}><p><strong>{s.tracking}</strong> {badge(s.status)}</p>
      {!!s.events.length&&<ul>{s.events.map((e:Row)=><li key={e.id}>{e.status} · {new Date(e.created_at).toLocaleString()}</li>)}</ul>}
      {['seller','warehouse','admin'].includes(account.role)&&s.status!=='delivered'&&<button className="button" onClick={()=>task('/shipments/'+s.tracking,'PATCH',{status:({picking:'packed',packed:'dispatched',dispatched:'delivered'} as Row)[s.status]})}>{({picking:'Mark packed',packed:'Dispatch',dispatched:'Mark delivered'} as Row)[s.status]}</button>}</div>)}</>}</section>;
}
