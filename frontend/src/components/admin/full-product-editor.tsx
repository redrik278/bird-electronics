'use client';
import {useEffect,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {categories} from '@/lib/catalog-shared';
import {AdminImagePicker} from '@/components/admin/admin-image-picker';
import styles from './full-product-editor.module.css';

type Product = {
 id:string;research_key:string;title:string;brand:string;model:string;category:string;
 price_bdt:number;compare_at_bdt:number|null;stock_available:number;active:boolean;
 supplier_verified:boolean;warranty_verified:boolean;image_rights_verified:boolean;
 image_url:string|null;gallery_images:string[];short_description:string;full_description:string;
 specifications:Record<string,string>;badge:string;featured:boolean;seo_title:string;
 seo_description:string;warranty_details:string;delivery_notes:string;version:string;
};
type SpecRow={name:string;value:string};
type FormDataState = {
 title:string;brand:string;model:string;category:string;priceBdt:string;compareAtBdt:string;
 availableStock:string;shortDescription:string;fullDescription:string;specRows:SpecRow[];
 imageUrl:string;galleryImages:string[];badge:string;featured:boolean;seoTitle:string;
 seoDescription:string;warrantyDetails:string;deliveryNotes:string;
 supplierVerified:boolean;warrantyVerified:boolean;imageRightsVerified:boolean;
 active:boolean;acknowledged:boolean;rightsConfirmed:boolean;
};
function fromProduct(p:Product):FormDataState{return {
 title:p.title||'',brand:p.brand||'',model:p.model||'',category:p.category||'',
 priceBdt:String(p.price_bdt),compareAtBdt:p.compare_at_bdt==null?'':String(p.compare_at_bdt),
 availableStock:String(p.stock_available),shortDescription:p.short_description||'',fullDescription:p.full_description||'',
 specRows:Object.entries(p.specifications||{}).map(([name,value])=>({name,value})),imageUrl:p.image_url||'',
 galleryImages:Array.isArray(p.gallery_images)?p.gallery_images:[],badge:p.badge||'',featured:p.featured,
 seoTitle:p.seo_title||'',seoDescription:p.seo_description||'',warrantyDetails:p.warranty_details||'',
 deliveryNotes:p.delivery_notes||'',supplierVerified:p.supplier_verified,warrantyVerified:p.warranty_verified,
 imageRightsVerified:p.image_rights_verified,active:p.active,acknowledged:false,rightsConfirmed:false
};}

export function FullProductEditor({id}:{id:string}){
 const [product,setProduct]=useState<Product|null>(null);
 const [form,setForm]=useState<FormDataState|null>(null);
 const [error,setError]=useState('');const [notice,setNotice]=useState('');
 const [loading,setLoading]=useState(true);const [saving,setSaving]=useState(false);
 const [galleryDraft,setGalleryDraft]=useState('');const [pickerKey,setPickerKey]=useState(0);
 async function load(){
  setLoading(true);setError('');
  try{const response=await fetch(`/api/admin/v36/products/${id}`,{cache:'no-store',credentials:'same-origin'});
   const json=await response.json();if(!response.ok)throw new Error(json.error||'Cannot load product');
   setProduct(json.product);setForm(fromProduct(json.product));setPickerKey(x=>x+1);
  }catch(e){setError(e instanceof Error?e.message:'Product could not be loaded');}
  finally{setLoading(false);}
 }
 useEffect(()=>{void load();},[id]); // eslint-disable-line react-hooks/exhaustive-deps
 const change=(values:Partial<FormDataState>)=>setForm(s=>s?{...s,...values}:s);
 function addGallery(){const value=galleryDraft.trim();if(!value)return;
  if(!value.startsWith('https://')&&!value.startsWith('/uploads/bird-products/')){setError('Use an HTTPS image link or an image uploaded with the control below.');return;}
  if(form?.galleryImages.includes(value)){setError('This gallery image is already listed.');return;}
  if((form?.galleryImages.length||0)>=8){setError('You can add up to 8 gallery images.');return;}
  change({galleryImages:[...(form?.galleryImages||[]),value]});setGalleryDraft('');setPickerKey(k=>k+1);setError('');
 }
 async function save(event:FormEvent<HTMLFormElement>){event.preventDefault();if(!form||!product||saving)return;
  const specs:Record<string,string>={};
  for(const row of form.specRows){
   const name=row.name.trim(),value=row.value.trim();
   if(!name&&!value)continue;
   if(!name||!value){setError('Complete both the specification name and its value, or remove that row.');return;}
   if(Object.prototype.hasOwnProperty.call(specs,name)){setError('Duplicate specification: '+name);return;}
   specs[name]=value;
  }
  if(!/^\d+$/.test(form.priceBdt)||!/^\d+$/.test(form.availableStock)||form.compareAtBdt!==''&&!/^\d+$/.test(form.compareAtBdt)){setError('Prices and stock must be nonnegative whole numbers.');return;}
  const payload={...form,priceBdt:Number(form.priceBdt),availableStock:Number(form.availableStock),
   compareAtBdt:form.compareAtBdt===''?null:Number(form.compareAtBdt),specifications:specs,expectedVersion:product.version};
  setSaving(true);setError('');setNotice('');
  try{const response=await fetch(`/api/admin/v36/products/${product.id}`,{method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
   const json=await response.json();if(!response.ok)throw Error(json.error||'Could not save product');
   setNotice('Product changes saved successfully. The verified catalog has been updated.');
   await load();window.scrollTo({top:0,behavior:'smooth'});
  }catch(e){setError(e instanceof Error?e.message:'Save failed. No changes committed.');}
  finally{setSaving(false);}
 }
 if(loading&&!form)return <div className={styles.card}>Loading complete product editor…</div>;
 if(!form||!product)return <div className={styles.card}><p role="alert">{error||'Product unavailable.'}</p><button type="button" onClick={()=>void load()}>Retry</button></div>;
 const changedImages=form.imageUrl!==(product.image_url||'')||JSON.stringify(form.galleryImages)!==JSON.stringify(product.gallery_images||[]);
 const text=(key:keyof FormDataState,label:string,maxLength:number,multiline=false)=>{
  const value=form[key];if(typeof value!=='string')return null;
  return <label key={key} className={styles.field}><span>{label}</span>{multiline?
   <textarea rows={key==='fullDescription'?7:3} maxLength={maxLength} value={value} onChange={e=>change({[key]:e.target.value} as Partial<FormDataState>)}/>:
   <input type="text" maxLength={maxLength} value={value} onChange={e=>change({[key]:e.target.value} as Partial<FormDataState>)}/>}</label>;
 };
 return <div className={styles.editor}>
  <div className={styles.summary}><strong>{product.brand} · {product.model}</strong><span>Stable catalog ID: {product.id}</span><small>Research identity is preserved even if you update the displayed brand or model.</small></div>
  {error&&<div role="alert" className={styles.error}>{error}</div>}
  {notice&&<div role="status" className={styles.success}>{notice}</div>}
  <form onSubmit={save} className={styles.form}>
   <section className={styles.card}><header><span className={styles.number}>01</span><div><h2>Product identity</h2><p>Customer-facing name, manufacturer, model and category.</p></div></header>
    <div className={styles.grid}>{text('title','Product title',350)}{text('brand','Brand / manufacturer',100)}{text('model','Model number',150)}
     <label className={styles.field}><span>Category</span><select value={form.category} onChange={e=>change({category:e.target.value})}>
      {!categories.some(c=>c.slug===form.category)&&<option value={form.category}>{form.category} (existing)</option>}
      {categories.map(c=><option key={c.slug} value={c.slug}>{c.title}</option>)}
     </select></label>{text('badge','Optional product badge',80)}
     <label className={styles.check}><input type="checkbox" checked={form.featured} onChange={e=>change({featured:e.target.checked})}/> Mark as featured</label>
    </div>
   </section>
   <section className={styles.card}><header><span className={styles.number}>02</span><div><h2>Descriptions & specifications</h2><p>Write what customers should see and add technical specifications without writing JSON.</p></div></header>
    <div className={styles.stack}>{text('shortDescription','Short listing description',1000,true)}{text('fullDescription','Full product description',10000,true)}
     <div className={styles.specHeading}><strong>Technical specifications ({form.specRows.length}/50)</strong><span>Enter the attribute and its value. For example: Screen size → 55 inches.</span></div>
     {form.specRows.map((row,i)=><div className={styles.specRow} key={i}>
      <label className={styles.field}><span>Specification name</span><input maxLength={90} value={row.name} placeholder="e.g. Cooling capacity" onChange={e=>change({specRows:form.specRows.map((r,idx)=>idx===i?{...r,name:e.target.value}:r)})}/></label>
      <label className={styles.field}><span>Value</span><input maxLength={300} value={row.value} placeholder="e.g. 1.5 ton" onChange={e=>change({specRows:form.specRows.map((r,idx)=>idx===i?{...r,value:e.target.value}:r)})}/></label>
      <button type="button" className={styles.removeSpec} onClick={()=>change({specRows:form.specRows.filter((_,idx)=>idx!==i)})} aria-label={`Remove specification ${i+1}`}>Remove</button>
     </div>)}
     <div><button type="button" className="btn btn-ghost" disabled={form.specRows.length>=50} onClick={()=>change({specRows:[...form.specRows,{name:'',value:''}]})}>+ Add specification</button></div>
    </div>
   </section>
   <section className={styles.card}><header><span className={styles.number}>03</span><div><h2>Product images & gallery</h2><p>Upload an image from your computer or paste an HTTPS image URL. The first image is shown on product cards.</p></div></header>
    <div className={styles.mediaLayout}><div>
     <AdminImagePicker key={`main-${pickerKey}`} initial={form.imageUrl} onChange={imageUrl=>change({imageUrl})}/>
     {form.imageUrl&&<div className={styles.preview}><img src={form.imageUrl} alt="Product main image preview"/><span>Main product image preview</span></div>}
    </div><div>
     <h3>Additional gallery images ({form.galleryImages.length}/8)</h3>
     <AdminImagePicker key={`gallery-${pickerKey}`} initial="" onChange={setGalleryDraft}/>
     <button className="btn btn-ghost" type="button" onClick={addGallery} disabled={form.galleryImages.length>=8||!galleryDraft.trim()}>Add this photo to gallery</button>
     {form.galleryImages.length>0&&<div className={styles.thumbs}>{form.galleryImages.map((url,i)=><div key={url} className={styles.thumb}><img src={url} alt={`Gallery image ${i+1}`}/><button type="button" onClick={()=>change({galleryImages:form.galleryImages.filter((_,idx)=>idx!==i)})}>Remove</button></div>)}</div>}
    </div></div>
    <label className={styles.check}><input type="checkbox" checked={form.imageRightsVerified} onChange={e=>change({imageRightsVerified:e.target.checked})}/> Image rights have been verified for this product</label>
    {changedImages&&<label className={styles.check}><input type="checkbox" checked={form.rightsConfirmed} onChange={e=>change({rightsConfirmed:e.target.checked})}/> I own or have permission to use the newly selected main and gallery images</label>}
   </section>
   <section className={styles.card}><header><span className={styles.number}>04</span><div><h2>Pricing, stock & merchant verification</h2><p>These are the live amounts used by the verified checkout system.</p></div></header>
    <div className={styles.grid}>
     <label className={styles.field}><span>Bird selling price (BDT)</span><input type="number" min="0" max="10000000" step="1" required value={form.priceBdt} onChange={e=>change({priceBdt:e.target.value})}/></label>
     <label className={styles.field}><span>Original / compare-at price (BDT, optional)</span><input type="number" min="0" max="10000000" step="1" value={form.compareAtBdt} onChange={e=>change({compareAtBdt:e.target.value})}/></label>
     <label className={styles.field}><span>Available unreserved stock</span><input type="number" min="0" max="100000" step="1" required value={form.availableStock} onChange={e=>change({availableStock:e.target.value})}/></label>
    </div>
    <div className={styles.checkGrid}>
     <label className={styles.check}><input type="checkbox" checked={form.supplierVerified} onChange={e=>change({supplierVerified:e.target.checked})}/> Supplier genuinely verified</label>
     <label className={styles.check}><input type="checkbox" checked={form.warrantyVerified} onChange={e=>change({warrantyVerified:e.target.checked})}/> Warranty terms genuinely verified</label>
     <label className={styles.check}><input type="checkbox" checked={form.active} onChange={e=>change({active:e.target.checked})}/> Publish for verified checkout</label>
     {form.active&&<label className={styles.check}><input type="checkbox" checked={form.acknowledged} onChange={e=>change({acknowledged:e.target.checked})}/> I confirm selling price, stock, supplier, warranty, and image rights are accurate and current</label>}
    </div>
   </section>
   <section className={styles.card}><header><span className={styles.number}>05</span><div><h2>Warranty, delivery & SEO</h2><p>Customer information and optional search-engine text.</p></div></header>
    <div className={styles.stack}>{text('warrantyDetails','Warranty information',1500,true)}{text('deliveryNotes','Delivery / installation details',1500,true)}{text('seoTitle','Search engine title',140)}{text('seoDescription','Search engine description',350,true)}</div>
   </section>
   <div className={styles.saveBar}><div><strong>Ready to save?</strong><span>Updates are version-checked and audited. No payment settings are changed.</span></div><button type="submit" className="btn btn-dark" disabled={saving}>{saving?'Saving product…':'Save ALL product details'}</button><Link href="/admin/verified-inventory" className="btn btn-ghost">Back to inventory</Link></div>
  </form>
 </div>;
}
