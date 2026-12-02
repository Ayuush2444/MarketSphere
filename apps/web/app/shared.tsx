'use client';
import {useEffect,useState,type FormEvent,type ReactNode} from 'react';
import {CircleAlert,ImageOff} from 'lucide-react';

export async function api<T>(route:string, method='GET',data?:unknown,idempotency?:string):Promise<T>{
  const response=await fetch('/gateway'+route,{method,headers:{...(data?{'Content-Type':'application/json'}:{}),...(idempotency?{'Idempotency-Key':idempotency}:{})},body:data?JSON.stringify(data):undefined});
  if(!response.ok) {
    const body=await response.json().catch(()=>null);
    throw new Error(body?.error?.message ?? 'The service could not complete your request.');
  }
  return response.status===204?undefined as T:response.json();
}
export const money=(value:number|string)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(value)/100);
export type Account={id:string;name:string;email:string;role:'customer'|'seller'|'warehouse'|'support'|'admin'};
export type Variant={id:string;label:string;sku:string;price:number;available:number};
export type Product={id:string;title:string;description:string;category:string;brand:string;store:string;price:number;image_url:string|null;rating:string|null;variants:Variant[];reviews:{name:string;rating:number;body:string;seller_response?:string}[]};
export type Task=(route:string,method:string,data?:unknown,key?:string)=>Promise<boolean>;
export function Photo({source,title}:{source:string|null;title:string}){
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[source]);
  return source&&!failed?<img src={source} alt={title} onError={()=>setFailed(true)}/>:<div className="photo-empty" aria-label="Product image unavailable"><ImageOff size={26}/></div>;
}
export function State({loading,error,empty}:{loading?:boolean;error?:Error|null;empty?:string}){
  if(error) return <p className="error" role="alert"><CircleAlert size={16}/>{error.message}</p>;
  if(loading) return <p role="status" className="quiet">Loading…</p>;
  return empty?<p className="quiet">{empty}</p>:null;
}
type Field={key:string;label:string;type?:string;options?:{value:string;label:string}[];required?:boolean;value?:string};
export function Fields({fields,label,onSubmit}:{fields:Field[];label:string;onSubmit:(values:Record<string,string>)=>Promise<boolean>}){
  const [busy,setBusy]=useState(false);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=event.currentTarget;
    const values=Object.fromEntries(Array.from(new FormData(form),([key,value])=>[key,String(value)]));
    setBusy(true);
    try {if(await onSubmit(values)) form.reset();} finally {setBusy(false);}
  }
  return <form className="fields" onSubmit={submit}>{fields.map(field=><label key={field.key}>{field.label}
    {field.options?<select name={field.key} required={field.required!==false} defaultValue={field.value}>{field.options.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select>:
     field.type==='textarea'?<textarea name={field.key} required={field.required!==false} defaultValue={field.value}/>:
     <input name={field.key} type={field.type??'text'} required={field.required!==false} defaultValue={field.value}/>}</label>)}
    <button className="button primary" disabled={busy}>{busy?'Saving…':label}</button></form>;
}
export function Table({columns,rows}:{columns:string[];rows:ReactNode[][]}){
  return <div className="table-wrap"><table><thead><tr>{columns.map(c=><th scope="col" key={c}>{c}</th>)}</tr></thead>
    <tbody>{rows.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody></table>
    {rows.length===0&&<p className="quiet">No records yet.</p>}</div>;
}
