'use client';
import {useState,useEffect,type FormEvent} from 'react';
import {QueryClient,QueryClientProvider,useQuery,useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {z} from 'zod';
import {ArrowDown,ArrowLeft,ArrowRight,Box,ChevronDown,Globe,Search,ShoppingBag,UserRound,Star} from 'lucide-react';
import {api,Fields,money,Photo,State,type Account,type Product,type Task} from './shared';
import Workspace from './workspace';

export default function Marketplace(){
  const [client]=useState(()=>new QueryClient({defaultOptions:{queries:{retry:false,staleTime:15000}}}));
  return <QueryClientProvider client={client}><Market/></QueryClientProvider>;
}
type Page='shop'|'signin'|'register'|'account'|'cart'|'product'|'reset';
function Market(){
  const cache=useQueryClient();
  const [page,navigate]=useState<Page>('shop'),[selected,select]=useState(''),[q,setQ]=useState(''),[search,setSearch]=useState(''),[category,setCategory]=useState(''),[sort,setSort]=useState('recent'),[number,setNumber]=useState(1);
  const [notice,setNotice]=useState<{text:string;ok:boolean}|null>(null);
  const account=useQuery({queryKey:['account'],queryFn:()=>api<Account>('/auth/me').catch(()=>null)});
  const cart=useQuery({queryKey:['cart'],queryFn:()=>api<Cart>('/cart'),enabled:account.data?.role==='customer'});
  const categories=useQuery({queryKey:['categories'],queryFn:()=>api<string[]>('/categories')});
  const products=useQuery({queryKey:['products',q,category,sort,number],queryFn:()=>api<{items:Product[];total:number;limit:number}>('/products?'+new URLSearchParams({q,category,sort,page:String(number)})),enabled:page==='shop'});
  const task:Task=async(route,method,data,key)=>{
    try {
      await api(route,method,data,key);
      await cache.invalidateQueries();
      setNotice({text:'Changes saved.',ok:true});
      return true;
    }catch(error){setNotice({text:(error as Error).message,ok:false});return false;}
  };
  useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(null),6000);return()=>clearTimeout(timer);},[notice]);
  function go(target:Page){navigate(target);window.scrollTo(0,0);}
  function filter(value:string){setCategory(value);setNumber(1);navigate('shop');requestAnimationFrame(()=>document.getElementById('catalog')?.scrollIntoView({behavior:'smooth'}));}
  function find(event:FormEvent){event.preventDefault();setQ(search);setNumber(1);filter('');}
  const cartCount=cart.data?.items.reduce((sum,item)=>sum+item.quantity,0)??0;
  return <>
    <header className="site-header"><div className="top shell">
      <button className="wordmark" onClick={()=>{setQ('');setCategory('');setSearch('');setNumber(1);go('shop');}}><span className="mark"><Globe size={22}/></span>MarketSphere</button>
      <form className="search" onSubmit={find}><Search size={17}/><input aria-label="Search products" placeholder="Search products, brands and more" value={search} onChange={e=>setSearch(e.target.value)}/></form>
      <div className="header-actions"><button className="nav-icon" onClick={()=>go(account.data?'account':'signin')}><UserRound size={20}/><span>{account.data?'Account':'Sign in'}</span></button>
      <button className="nav-icon bag" onClick={()=>go(account.data?.role==='customer'?'cart':account.data?'account':'signin')} aria-label={'Cart, '+cartCount+' items'}><ShoppingBag size={20}/><span>{cartCount}</span></button></div>
    </div><nav className="category-nav shell" aria-label="Shop categories"><button className={!category?'active':''} onClick={()=>filter('')}>All products</button>
      {categories.data?.map(c=><button className={category===c?'active':''} key={c} onClick={()=>filter(c)}>{c}</button>)}
      <button className="sell-link" onClick={()=>go(account.data?'account':'register')}>Sell on MarketSphere <ArrowRight size={14}/></button>
    </nav></header>
    <main className="shell">
      {page==='shop'&&<>
        {!q&&!category&&<section className="hero"><div className="hero-copy"><p className="eyebrow">THE INDEPENDENT MARKETPLACE</p><h1>Good things<br/>from great shops.</h1><p>Discover thoughtful finds from independent sellers, all in one place.</p><button className="button light" onClick={()=>filter('')}>Shop the collection <ArrowDown size={16}/></button></div><div className="hero-art" aria-hidden="true"/></section>}
        <section id="catalog" className="catalog"><div className="section-head"><div><h2>{q?'Search results for “'+q+'”':category||'Explore the marketplace'}</h2><p>{products.data?.total??0} products</p></div>
        <label className="sort"><span>Sort by</span><select value={sort} onChange={e=>{setSort(e.target.value);setNumber(1);}}><option value="recent">Newest</option><option value="price_asc">Price, low to high</option><option value="price_desc">Price, high to low</option></select><ChevronDown size={15}/></label></div>
        <State loading={products.isLoading} error={products.error} empty={products.data?.items.length===0?'No products match your search.':undefined}/>
        <div className="product-grid">{products.data?.items.map(p=><article className="product" key={p.id}><button className="image-button" aria-label={'View '+p.title} onClick={()=>{select(p.id);go('product');}}><Photo source={p.image_url} title={p.title}/></button><div className="product-info"><p className="eyebrow">{p.brand}</p><button className="product-name" onClick={()=>{select(p.id);go('product');}}>{p.title}</button><div className="price-line"><strong>{money(p.price)}</strong>{p.rating&&<span><Star size={14}/>{p.rating}</span>}</div></div></article>)}</div>
        {(number>1||!!products.data&&number*products.data.limit<products.data.total)&&<div className="pagination"><button className="button" disabled={number===1} onClick={()=>setNumber(number-1)}>Previous</button><span>Page {number}</span><button className="button" disabled={!products.data||number*products.data.limit>=products.data.total} onClick={()=>setNumber(number+1)}>Next</button></div>}
        </section></>}
      {page==='product'&&<Detail id={selected} account={account.data} task={task} go={go}/>}
      {(page==='signin'||page==='register'||page==='reset')&&<SignIn page={page} go={go} task={task}/>}
      {page==='cart'&&<CartView data={cart.data} error={cart.error} loading={cart.isLoading} task={task} go={go}/>}
      {page==='account'&&account.data&&<Workspace account={account.data} task={task} logout={async()=>{if(await task('/auth/logout','POST'))go('shop');}}/>}
    </main>
    <footer><div className="shell footer-row"><span className="footer-brand"><Globe size={20}/> MarketSphere</span><span>Independent shops. One marketplace.</span></div></footer>
    {notice&&<div className={'toast '+(notice.ok?'success':'failure')} role={notice.ok?'status':'alert'}>{notice.text}<button aria-label="Dismiss notification" onClick={()=>setNotice(null)}>×</button></div>}
  </>;
}
function Detail({id,account,task,go}:{id:string;account:Account|null|undefined;task:Task;go:(page:Page)=>void}){
  const data=useQuery({queryKey:['product',id],queryFn:()=>api<Product>('/products/'+id)});
  const [relatedId,setRelatedId]=useState('');
  const current=relatedId||id;
  const relatedProduct=useQuery({queryKey:['product',current],queryFn:()=>api<Product>('/products/'+current),enabled:!!relatedId});
  const recommendations=useQuery({queryKey:['recommendations',current],queryFn:()=>api<{items:Product[]}>('/products/'+current+'/recommendations')});
  const [variant,setVariant]=useState(''),[qty,setQty]=useState(1);
  const product=relatedId?relatedProduct:data;
  const p=product.data,v=p?.variants.find(v=>v.id===variant)??p?.variants[0];
  return <section className="content"><button className="back" onClick={()=>go('shop')}><ArrowLeft size={16}/> Back to shop</button><State error={product.error} loading={product.isLoading}/>
    {p&&<><div className="detail"><div className="detail-photo"><Photo source={p.image_url} title={p.title}/></div><div>
      <p className="eyebrow">{p.brand} / {p.category}</p><h1>{p.title}</h1><p className="muted">Sold by {p.store}</p><strong className="detail-price">{money(v?.price??p.price)}</strong><p>{p.description}</p>
      <label className="detail-field">Variant<select value={v?.id??''} onChange={e=>{setVariant(e.target.value);setQty(1);}}>{p.variants.map(v=><option key={v.id} value={v.id}>{v.label} · {v.available} available</option>)}</select></label>
      <label className="detail-field">Quantity<input type="number" min="1" max={Math.min(v?.available??1,99)} value={qty} onChange={e=>setQty(Number(e.target.value))}/></label>
      <button className="button primary" disabled={!v?.available||qty<1||qty>v.available||qty>99||!!account&&account.role!=='customer'} onClick={async()=>{if(!account){go('signin');return;}if(v&&await task('/cart/'+v.id,'PUT',{quantity:qty}))go('cart');}}><ShoppingBag size={17}/> Add to cart</button>
    </div></div><section className="panel"><h2>Customer reviews</h2>{p.reviews.length?p.reviews.map(r=><article className="review" key={r.name+r.body}><strong>{r.name} · {r.rating}/5</strong><p>{r.body}</p>{r.seller_response&&<p className="muted">Seller response — {r.seller_response}</p>}</article>):<p className="quiet">No reviews yet.</p>}</section></>}
    {!!recommendations.data?.items.length&&<section><h2>Related products</h2><div className="product-grid">{recommendations.data.items.map(item=>
      <article className="product" key={item.id}><button className="image-button" aria-label={'View '+item.title} onClick={()=>{setRelatedId(item.id);setVariant('');setQty(1);window.scrollTo(0,0);}}><Photo source={item.image_url} title={item.title}/></button>
      <div className="product-info"><strong>{item.title}</strong><p>{money(item.price)}</p></div></article>)}</div></section>}
  </section>;
}
const credentials=z.object({email:z.email(),password:z.string().min(12,'Use at least 12 characters.')});
function SignIn({page,go,task}:{page:Page;go:(page:Page)=>void;task:Task}){
  const {register,handleSubmit,formState:{errors,isSubmitting}}=useForm<z.infer<typeof credentials>>({resolver:zodResolver(credentials)});
  const [seller,setSeller]=useState(false);
  return <section className="content auth-panel panel"><h1>{page==='signin'?'Sign in':page==='register'?'Create an account':'Reset password'}</h1>
    {page==='signin'?<form className="fields" onSubmit={handleSubmit(async data=>{if(await task('/auth/login','POST',data))go('account');})}>
      <label>Email<input type="email" autoComplete="email" {...register('email')}/>{errors.email&&<small role="alert">{errors.email.message}</small>}</label>
      <label>Password<input type="password" autoComplete="current-password" {...register('password')}/>{errors.password&&<small role="alert">{errors.password.message}</small>}</label>
      <button className="button primary" disabled={isSubmitting}>Sign in</button>
    </form>:page==='register'?<>
      <label className="checkbox"><input type="checkbox" checked={seller} onChange={e=>setSeller(e.target.checked)}/> Register as a seller</label>
      <Fields label="Create account" fields={[{key:'name',label:'Name'},{key:'email',label:'Email',type:'email'},{key:'password',label:'Password (at least 12 characters)',type:'password'},...(seller?[{key:'store',label:'Store name'},{key:'business',label:'Business name'},{key:'contact',label:'Business contact'}]:[])]} onSubmit={async data=>{const ok=await task('/auth/register','POST',{...data,role:seller?'seller':'customer'});if(ok)go('signin');return ok;}}/>
    </>:<Fields label="Set new password" fields={[{key:'email',label:'Email',type:'email'},{key:'token',label:'Local reset code'},{key:'password',label:'New password',type:'password'}]} onSubmit={async data=>{const ok=await task('/auth/reset','POST',data);if(ok)go('signin');return ok;}}/>}
    <div className="auth-links">{page!=='signin'&&<button className="back" onClick={()=>go('signin')}>Sign in</button>}{page==='signin'&&<><button className="back" onClick={()=>go('register')}>Create account</button><button className="back" onClick={()=>go('reset')}>Reset password</button></>}</div></section>;
}
type Cart={items:{variant_id:string;title:string;label:string;price:number;quantity:number;available:number}[];subtotal:number};
function CartView({data,error,loading,task,go}:{data?:Cart;error:Error|null;loading:boolean;task:Task;go:(page:Page)=>void}){
  const addresses=useQuery({queryKey:['addresses'],queryFn:()=>api<{id:string;label:string;city:string}[]>('/addresses')});
  const [ordered,setOrdered]=useState<{id:string;number:string}|null>(null),[notice,setNotice]=useState('');
  return <section className="content"><h1>Shopping bag</h1><State loading={loading} error={error}/>
    {ordered?<div className="panel"><h2>Order #{ordered.number}</h2><p>Choose a simulated payment outcome.</p>
      <div className="actions">{['success','failure','cancel'].map(result=><button className="button" key={result} onClick={async()=>{if(await task('/orders/'+ordered.id+'/payment','POST',{outcome:result},crypto.randomUUID()))go('account');}}>{result==='success'?'Pay with sandbox':result==='failure'?'Simulate failure':'Cancel payment'}</button>)}</div>
    </div>:!data?.items.length?<div className="panel"><Box size={24}/><p>Your shopping bag is empty.</p><button className="button primary" onClick={()=>go('shop')}>Browse products</button></div>:
    <div className="cart-grid"><section className="panel"><h2>Items</h2>{data.items.map(i=><div className="cart-line" key={i.variant_id}><div><strong>{i.title}</strong><p>{i.label} · {money(i.price)}</p></div>
      <div className="actions"><button className="button" aria-label={'Decrease '+i.title} disabled={i.quantity<=1} onClick={()=>task('/cart/'+i.variant_id,'PUT',{quantity:i.quantity-1})}>−</button><span>{i.quantity}</span>
      <button className="button" aria-label={'Increase '+i.title} disabled={i.quantity>=Math.min(i.available,99)} onClick={()=>task('/cart/'+i.variant_id,'PUT',{quantity:i.quantity+1})}>+</button>
      <button className="back" onClick={()=>task('/cart/'+i.variant_id,'DELETE')}>Remove</button></div></div>)}
      <p><strong>Subtotal {money(data.subtotal)}</strong></p></section>
      <section className="panel"><h2>Delivery and checkout</h2><State error={addresses.error} loading={addresses.isLoading}/>
      <details open={!addresses.data?.length}><summary>Add a delivery address</summary><Fields label="Save address" fields={['label','recipient','street','city','postal_code'].map((key,index)=>({key,label:['Label','Recipient','Street','City','Postal code'][index]}))} onSubmit={d=>task('/addresses','POST',d)}/></details>
      {!!addresses.data?.length&&<Fields label="Place order" fields={[{key:'address',label:'Delivery address',options:addresses.data.map(a=>({value:a.id,label:a.label+' · '+a.city}))},{key:'method',label:'Shipping',options:[{value:'standard',label:'Standard · $5.99'},{value:'express',label:'Express · $12.99'}]},{key:'coupon',label:'Coupon code',required:false}]} onSubmit={async d=>{try{const reference='checkout-'+JSON.stringify(d);const key=sessionStorage.getItem(reference)??crypto.randomUUID();sessionStorage.setItem(reference,key);const value=await api<{id:string;number:string}>('/checkout','POST',d,key);sessionStorage.removeItem(reference);setOrdered(value);return true;}catch(e){setNotice((e as Error).message);return false;}}}/>}
      {notice&&<p className="error" role="alert">{notice}</p>}</section></div>}
  </section>;
}
