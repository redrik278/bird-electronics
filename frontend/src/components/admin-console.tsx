'use client';
import {useEffect,useState} from 'react';
import {categories} from '@/lib/catalog-shared';
import {AdminImagePicker} from '@/components/admin/admin-image-picker';
import {apiFetch} from '@/lib/api-client';
type P={id:string;title:string;slug:string;brand:string;category:string;price:number;oldPrice:number|null;stock:number;active:boolean;featured:boolean;short:string;specs:Record<string,string>;image:string|null;emoji:string;accent:string;badge:string|null};
type O={id:string;shipping_name:string;status:string;total_bdt:number;created_at:string};
export function AdminConsole(){
 const [tab,setTab]=useState<'products'|'orders'>('products'),[products,setProducts]=useState<P[]>([]),[orders,setOrders]=useState<O[]>([]),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[editing,setEditing]=useState<P|null>(null);
 async function refresh(){const [p,o]=await Promise.all([apiFetch('/api/admin/products').then(r=>r.json()),apiFetch('/api/admin/orders').then(r=>r.json())]);setProducts(p.products||[]);setOrders(o.orders||[]);}
 useEffect(()=>{
  // Fetch in the effect, and update React state only after the asynchronous
  // response arrives. An unmount guard avoids stale dashboard updates.
  let active = true;
  void Promise.all([
   apiFetch('/api/admin/products').then(response=>{if(!response.ok)throw new Error('Products unavailable');return response.json();}),
   apiFetch('/api/admin/orders').then(response=>{if(!response.ok)throw new Error('Orders unavailable');return response.json();})
  ]).then(([productData,orderData])=>{
   if (!active) return;
   setProducts(productData.products||[]);
   setOrders(orderData.orders||[]);
  }).catch(()=>{if(active)setNotice('Unable to load dashboard');});
  return ()=>{active=false;};
 },[]);
 async function saveProduct(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setNotice('');const formElement=e.currentTarget;const form=new FormData(formElement);const title=String(form.get('title')||'');const slug=String(form.get('slug')||'').trim()||title.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 try{const rawSpecs=String(form.get('specs')||'{}');const specs=JSON.parse(rawSpecs);if(!specs||typeof specs!=='object'||Array.isArray(specs))throw new Error('Specifications must be a JSON object, for example {"Memory":"16GB"}.');
 const payload={title,slug,brand:String(form.get('brand')||''),category:String(form.get('category')||''),price:Number(form.get('price')),oldPrice:form.get('oldPrice')?Number(form.get('oldPrice')):null,stock:Number(form.get('stock')),short:String(form.get('short')||''),image:String(form.get('image')||''),emoji:String(form.get('emoji')||'📦'),accent:String(form.get('accent')||'#e3edf2'),badge:String(form.get('badge')||''),featured:form.has('featured'),active:form.has('active'),specs};
 const url=editing?'/api/admin/products/'+editing.id:'/api/admin/products';const res=await apiFetch(url,{method:editing?'PATCH':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const j=await res.json();if(!res.ok)throw new Error(j.error||'Save failed');setNotice(editing?'Product updated':'Product added');setEditing(null);formElement.reset();await refresh();}catch(err){setNotice(err instanceof Error?err.message:'Unable to save product');}finally{setBusy(false);}}
 async function updateOrder(id:string,status:string){const res=await apiFetch('/api/admin/orders/'+id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status})});const j=await res.json();setNotice(res.ok?'Order updated':j.error||'Invalid status change');await refresh();}
 const field=(name:string,label:string,type='text',props:Record<string,string|number>={})=><label key={name}>{label}<input name={name} type={type} defaultValue={editing?.[name as keyof P] as string|number|undefined??''} {...props}/></label>;
 return <div className="admin-console"><div className="admin-tabs"><button className={tab==='products'?'active':''} onClick={()=>setTab('products')}>Products ({products.length})</button><button className={tab==='orders'?'active':''} onClick={()=>setTab('orders')}>Orders ({orders.length})</button></div>{notice&&<div className="warning-banner" role="status">{notice}</div>}{tab==='products'?<>
 <div className="admin-card"><h2>{editing?'Edit product':'Add product'}</h2><form key={editing?.id||'new'} className="admin-form" onSubmit={saveProduct}>
 {field('title','Product title','text',{required:'required',minLength:3})}
 {field('slug','URL slug (leave blank to generate)')}
 {field('brand','Brand','text',{required:'required'})}
 <label>Category<select name="category" defaultValue={editing?.category||'televisions'}>{categories.map(c=><option key={c.slug} value={c.slug}>{c.title}</option>)}</select></label>
 {field('price','Price (BDT)','number',{required:'required',min:0})}
 {field('oldPrice','Original price (optional)','number',{min:0})}
 {field('stock','Available stock','number',{required:'required',min:0})}
 {field('badge','Badge (optional)')}
 {field('emoji','Product icon (fallback)')}
 {field('accent','Background hex color')}
 <div className="span-2"><AdminImagePicker name="image" initial={editing?.image||''}/></div>
 <label className="span-2">Short description<input name="short" defaultValue={editing?.short||''}/></label>
 <label className="span-3">Specifications (JSON object)<textarea rows={4} name="specs" defaultValue={editing?JSON.stringify(editing.specs,null,2):'{"Warranty":"Manufacturer policy"}'}/></label>
 <label className="admin-check"><input type="checkbox" name="active" defaultChecked={editing?.active??false}/> Visible in store</label>
 <label className="admin-check"><input type="checkbox" name="featured" defaultChecked={editing?.featured??false}/> Featured</label>
 <div className="admin-form-actions"><button className="btn btn-dark" disabled={busy}>{busy?'Saving...':editing?'Save changes':'Add product'}</button>{editing&&<button className="btn btn-ghost" type="button" onClick={()=>setEditing(null)}>Cancel editing</button>}</div></form></div>
 <div className="admin-card"><h2>Inventory</h2><div className="table-scroll"><table><thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Visible</th><th>Action</th></tr></thead><tbody>{products.map(p=><tr key={p.id}><td>{p.title}</td><td>৳{p.price}</td><td>{p.stock}</td><td>{p.active?'Yes':'No'}</td><td><button className="inline-btn" onClick={()=>{setEditing(p);window.scrollTo({top:300,behavior:'smooth'});}}>Edit</button></td></tr>)}</tbody></table></div></div>
 </>:<div className="admin-card"><h2>Orders</h2><div className="table-scroll"><table><thead><tr><th>Reference</th><th>Customer</th><th>Total</th><th>Status</th><th>Action</th></tr></thead><tbody>{orders.map(o=><tr key={o.id}><td>{o.id.slice(0,8)}</td><td>{o.shipping_name}</td><td>৳{o.total_bdt}</td><td>{o.status}</td><td><select aria-label={'Set status for '+o.id} defaultValue="" onChange={e=>updateOrder(o.id,e.target.value)}><option value="" disabled>Update…</option>{['processing','shipped','delivered','cancelled'].map(s=><option key={s} value={s}>{s}</option>)}</select></td></tr>)}</tbody></table></div></div>}</div>;
}
