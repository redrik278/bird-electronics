'use client';

import {useEffect,useState,useRef} from 'react';
import styles from './verified-inventory-console.module.css';

type Product = {
  id:string; brand:string; model:string; title:string; category:string;
  price_bdt:number; stock_available:number; active:boolean;
  supplier_verified:boolean; warranty_verified:boolean; image_rights_verified:boolean;
  version:string;
};
type Summary = {total:number;priced:number;active:number;stocked:number};
type Status = 'all'|'priced'|'unpriced'|'active'|'draft';
type Edit = {priceBdt:string;availableStock:string;supplierVerified:boolean;warrantyVerified:boolean;imageRightsVerified:boolean;active:boolean;acknowledged:boolean};

function fromProduct(p:Product):Edit {
  return {priceBdt:String(p.price_bdt),availableStock:String(p.stock_available),
    supplierVerified:p.supplier_verified,warrantyVerified:p.warranty_verified,
    imageRightsVerified:p.image_rights_verified,active:p.active,acknowledged:false};
}

export function VerifiedInventoryConsole() {
  const [products,setProducts]=useState<Product[]>([]);
  const [summary,setSummary]=useState<Summary|null>(null);
  const [filteredTotal,setFilteredTotal]=useState(0);
  const [page,setPage]=useState(1);
  const [status,setStatus]=useState<Status>('all');
  const [searchText,setSearchText]=useState('');
  const [query,setQuery]=useState('');
  const [reload,setReload]=useState(0);
  const [selected,setSelected]=useState<Product|null>(null);
  const editorRef=useRef<HTMLElement|null>(null);
  const [edit,setEdit]=useState<Edit|null>(null);
  const [message,setMessage]=useState('');
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);

  useEffect(()=>{
    let alive=true;
    const controller=new AbortController();
    void fetch(`/api/admin/verified-inventory?page=${page}&status=${status}&q=${encodeURIComponent(query)}`,
      {cache:'no-store',signal:controller.signal})
      .then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||'Cannot load inventory');return data;})
      .then(data=>{if(!alive)return;setProducts(data.products||[]);setSummary(data.summary||null);setFilteredTotal(data.filteredTotal||0);setLoading(false);})
      .catch(e=>{if(alive){setMessage(e.message||'Cannot load inventory');setLoading(false);}});
    return ()=>{alive=false;controller.abort();};
  },[page,status,query,reload]);

  function selectProduct(product:Product) {setSelected(product);setEdit(fromProduct(product));setMessage('');}
  useEffect(()=>{if(selected&&edit){editorRef.current?.scrollIntoView({behavior:'smooth',block:'start'});editorRef.current?.focus({preventScroll:true});}},[selected]);
  const update=(change:Partial<Edit>)=>setEdit(previous=>previous?{...previous,...change}:previous);
  async function save(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if(!selected||!edit)return;
    if(!/^\d+$/.test(edit.priceBdt)||!/^\d+$/.test(edit.availableStock)) {setMessage('Enter nonnegative whole amounts for price and stock.');return;}
    const payload={priceBdt:Number(edit.priceBdt),availableStock:Number(edit.availableStock),
      supplierVerified:edit.supplierVerified,warrantyVerified:edit.warrantyVerified,
      imageRightsVerified:edit.imageRightsVerified,active:edit.active,
      acknowledged:edit.acknowledged,expectedVersion:selected.version};
    setSaving(true);setMessage('');
    try{
      const response=await fetch(`/api/admin/verified-inventory/${selected.id}`,{
        method:'PATCH',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(payload)
      });
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||'Unable to save');
      setMessage(`${selected.brand} ${selected.model} saved. ${edit.active?'Published for verified checkout.':'Still a draft / unavailable.'}`);
      setSelected(null);setEdit(null);setReload(r=>r+1);
    }catch(error){setMessage(error instanceof Error?error.message:'Update failed');}
    finally{setSaving(false);}
  }

  const totalPages=Math.max(1,Math.ceil(filteredTotal/25));
  return <div className={styles.wrap}>
    <section className={styles.stats} aria-label="Inventory summary">
      <div><strong>{summary?.total??'—'}</strong><span>Total research products</span></div>
      <div><strong>{summary?.priced??'—'}</strong><span>With draft / selling prices</span></div>
      <div><strong>{summary?.stocked??'—'}</strong><span>With available stock</span></div>
      <div><strong>{summary?.active??'—'}</strong><span>Published for verified checkout</span></div>
    </section>
    <p className={styles.warning}>Prices imported from online sources are references, not automatic sale approvals. Only publish a product after confirming its actual selling price, unreserved stock, supplier, warranty, and image permissions. These edits do not change payment settings.</p>
    <section className={styles.panel}>
      <h2>Find a product</h2>
      <form className={styles.filters} onSubmit={e=>{e.preventDefault();setPage(1);setQuery(searchText.trim());}}>
        <label>Search title, brand or model<input value={searchText} maxLength={100} onChange={e=>setSearchText(e.target.value)} placeholder="e.g. Haier 43P7 PRO"/></label>
        <label>Show
          <select value={status} onChange={e=>{setStatus(e.target.value as Status);setPage(1);}}>
            <option value="all">All</option><option value="priced">With prices</option><option value="unpriced">Without prices</option><option value="active">Published</option><option value="draft">Draft / inactive</option>
          </select>
        </label>
        <button className="btn btn-dark" type="submit">Search</button>
      </form>
      <p className={styles.hint}>{loading?'Loading…':`${filteredTotal} matching products · Page ${page} of ${totalPages}`}</p>
    {selected&&edit&&<section ref={editorRef} id="bird-v35-verified-editor" tabIndex={-1} className={styles.panel} aria-label="Edit verified product">
      <h2>Manage: {selected.brand} {selected.model}</h2>
      <p className={styles.hint}>{selected.title}</p>
      <form onSubmit={save} className={styles.editForm}>
        <label>Bird selling price (BDT)<input type="number" min={0} max={10000000} step={1} required value={edit.priceBdt} onChange={e=>update({priceBdt:e.target.value})}/></label>
        <label>Available, unreserved stock<input type="number" min={0} max={100000} step={1} required value={edit.availableStock} onChange={e=>update({availableStock:e.target.value})}/></label>
        <fieldset className={styles.checks}><legend>Merchant verification (tick only if actually confirmed)</legend>
          <label><input type="checkbox" checked={edit.supplierVerified} onChange={e=>update({supplierVerified:e.target.checked})}/> Authentic supplier confirmed</label>
          <label><input type="checkbox" checked={edit.warrantyVerified} onChange={e=>update({warrantyVerified:e.target.checked})}/> Warranty terms confirmed</label>
          <label><input type="checkbox" checked={edit.imageRightsVerified} onChange={e=>update({imageRightsVerified:e.target.checked})}/> Rights to use product image confirmed</label>
        </fieldset>
        <fieldset className={styles.checks}><legend>Publishing</legend>
          <label><input type="checkbox" checked={edit.active} onChange={e=>update({active:e.target.checked})}/> Publish in verified checkout</label>
          {edit.active&&<label><input type="checkbox" checked={edit.acknowledged} onChange={e=>update({acknowledged:e.target.checked})}/> I confirm the price, available stock and verification evidence are genuine and current.</label>}
        </fieldset>
        <div className={styles.actions}><button type="submit" className="btn btn-dark" disabled={saving}>{saving?'Saving…':'Save verified inventory'}</button><button type="button" className="btn btn-ghost" onClick={()=>{setSelected(null);setEdit(null);}}>Cancel</button></div>
      </form>
    </section>}
      <div className="table-scroll"><table><thead><tr><th>Product</th><th>Price</th><th>Available</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>{products.map(p=><tr key={p.id}><td><strong>{p.brand} {p.model}</strong><div className={styles.hint}>{p.title}</div></td><td>৳{Number(p.price_bdt).toLocaleString('en-BD')}</td><td>{p.stock_available}</td><td>{p.active?'Published':'Draft'}</td><td><a className="inline-btn" href={`/admin/products/${p.id}`} aria-label={`Edit all details and images for ${p.title}`}>Manage details & images</a></td></tr>)}</tbody>
      </table></div>
      {!loading&&products.length===0&&<p>No products match this filter.</p>}
      <nav className={styles.pages} aria-label="Inventory pages"><button type="button" disabled={page===1} onClick={()=>setPage(x=>x-1)}>Previous</button><span>{page} / {totalPages}</span><button type="button" disabled={page>=totalPages} onClick={()=>setPage(x=>x+1)}>Next</button></nav>
    </section>
    {message&&<p className={styles.message} role="status">{message}</p>}

  </div>;
}
