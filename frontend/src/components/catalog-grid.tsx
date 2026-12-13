/* bird-v40 localized customer interface */
'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Translate} from './presentation-preferences';
import type {Product} from '@/lib/catalog-shared';
import {categories} from '@/lib/catalog-shared';
import {usePreferences} from './presentation-preferences';
import {ProductCard} from './product-card';
import {apiUrl} from '@/lib/api-base';
import {SlidersHorizontal,Search,ChevronLeft,ChevronRight} from 'lucide-react';
// Reuse recent catalog responses when customers revisit filters. Bounded in-memory only.
// Never cache orders, payment information, inventory approval or other checkout data here.
const catalogCache = new Map<string,{at:number;products:Product[];hasMore:boolean}>();
const CATALOG_TTL_MS=30_000;
function catalogArgs(category:string,brand:string,query:string,sort:string,max:string,page:number){
 const args=new URLSearchParams({q:query,category,brand,sort:sort==='featured'?'latest':sort,page:String(page),limit:'24'});
 if(max)args.set('maxPrice',max);
 return args;
}
function cacheCatalog(key:string,products:Product[],hasMore:boolean){
 if(catalogCache.size>=40)catalogCache.delete(catalogCache.keys().next().value!);
 catalogCache.set(key,{at:Date.now(),products,hasMore});
}
export function CatalogGrid({products:initial,initialCategory='',initialQuery='',initialMax='',initialBrand=''}:{products:Product[];initialCategory?:string;initialQuery?:string;initialMax?:string;initialBrand?:string}){
 const {t}=usePreferences();
 const [category,setCategory]=useState(initialCategory),[brand,setBrand]=useState(initialBrand),[query,setQuery]=useState(initialQuery),[sort,setSort]=useState('featured'),[max,setMax]=useState(initialMax),[page,setPage]=useState(1),[products,setProducts]=useState(initial),[hasMore,setHasMore]=useState(initial.length>=24),[loading,setLoading]=useState(false);
 const initialRequestKey=useMemo(()=>catalogArgs(initialCategory,initialBrand,initialQuery,'featured',initialMax,1).toString(),[initialCategory,initialBrand,initialQuery,initialMax]);
 const initialSeen=useRef(false);
 const previousQuery=useRef(initialQuery);
 useEffect(()=>{
   const key=catalogArgs(category,brand,query,sort,max,page).toString();
   // Server-rendered first page is already up to date. Do not fetch it again on hydration.
   if(!initialSeen.current && key===initialRequestKey){
     initialSeen.current=true;
     cacheCatalog(key,initial,initial.length>=24);
     return;
   }
   initialSeen.current=true;
   const cached=catalogCache.get(key);
   if(cached && Date.now()-cached.at<CATALOG_TTL_MS){
     setProducts(cached.products);setHasMore(cached.hasMore);setLoading(false);
     previousQuery.current=query;
     return;
   }
   const typing=query!==previousQuery.current;
   previousQuery.current=query;
   const controller=new AbortController();
   setLoading(true);
   const timeout=setTimeout(async()=>{
     try{
       const res=await fetch(apiUrl('/api/products?'+key),{signal:controller.signal,cache:'no-store'});
       if(!res.ok)throw new Error('Catalog unavailable');
       const result=await res.json();
       const nextProducts=Array.isArray(result.products)?result.products:[];
       const more=Boolean(result.hasMore);
       cacheCatalog(key,nextProducts,more);
       if(!controller.signal.aborted){setProducts(nextProducts);setHasMore(more);}
     }catch(err){
       if(!controller.signal.aborted)console.error('Catalog request failed',err);
     }finally{
       if(!controller.signal.aborted)setLoading(false);
     }
   },typing?130:0);
   return()=>{controller.abort();clearTimeout(timeout);};
 },[category,brand,query,sort,max,page,initialRequestKey,initial]);

 const fallbackBrands=useMemo(()=>['TCL','Hisense','Xiaomi','Haier','Konka','Walton','Samsung','LG','Gree','Midea','VISION','Philips','Panasonic','Sharp','Oraimo','Smart','Bosch','Whirlpool','Hitachi','Pigeon','TESY'],[]);
 const [brands,setBrands]=useState<string[]>(fallbackBrands);
 const [filtersOpen,setFiltersOpen]=useState(false);
 // Do not compile and fetch the brand endpoint during every category navigation.
 // The select triggers the request only when a customer actually needs it.
 const brandsRequest=useRef<AbortController|null>(null);
 const activeCategoryRef=useRef(category);activeCategoryRef.current=category;
 const loadedForCategory=useRef(new Set<string>());
 useEffect(()=>()=>{brandsRequest.current?.abort();},[]);
 const loadBrands=()=>{
   const requestedCategory=category;
   if(loadedForCategory.current.has(requestedCategory)||brandsRequest.current)return;
   const controller=new AbortController();brandsRequest.current=controller;
   fetch(apiUrl('/api/products/brands?category='+encodeURIComponent(requestedCategory)),{signal:controller.signal,cache:'no-store'})
     .then(r=>r.ok?r.json():Promise.reject(new Error('Brand list unavailable')))
     .then((data:{brands?:string[]})=>{
       if(!controller.signal.aborted&&Array.isArray(data.brands)){
         loadedForCategory.current.add(requestedCategory);
         if(requestedCategory===activeCategoryRef.current){
           setBrands(data.brands);
           setBrand(previous=>previous&&!data.brands!.some(b=>b.toLowerCase()===previous.toLowerCase())?'':previous);
         }
       }
     })
     .catch(()=>{})
     .finally(()=>{if(brandsRequest.current===controller)brandsRequest.current=null;});
 };
 const resetPage=()=>setPage(1);
 return <div className="catalog-layout"><button type="button" className="mobile-filter-toggle" aria-expanded={filtersOpen} aria-controls="bird-category-filters" onClick={()=>setFiltersOpen(v=>!v)}><SlidersHorizontal size={18}/>{t('Filters')} {filtersOpen?'−':'+'}</button><aside id="bird-category-filters" className={'filter-panel'+(filtersOpen?' filter-panel-open':'')}><div className="filter-title"><SlidersHorizontal size={18}/><b>{t("Filters")}</b><button onClick={()=>{setCategory('');setBrand('');setQuery('');setMax('');resetPage();}}>{t("Clear")}</button></div>
 <div className="filter-group"><h3>{t("Category")}</h3><label className="filter-radio"><input checked={!category} type="radio" name="category" onChange={()=>{setCategory('');setBrand('');resetPage();}}/> {t("All appliances")}</label>{categories.map(c=><label className="filter-radio" key={c.slug}><input checked={category===c.slug} type="radio" name="category" onChange={()=>{setCategory(c.slug);setBrand('');resetPage();}}/> {t(c.title)}</label>)}</div>
 <div className="filter-group"><h3>{t("Brand")}</h3><select aria-label="Filter by brand" value={brand} onPointerDown={loadBrands} onFocus={loadBrands} onChange={e=>{setBrand(e.target.value);resetPage();}}><option value="">{t("All brands")}</option>{brands.map(b=><option key={b} value={b}>{b}</option>)}</select></div>
 <div className="filter-group"><h3>{t("Market reference price")}</h3><select value={max} onChange={e=>{setMax(e.target.value);resetPage();}} aria-label="Maximum reference price"><option value="">{t("Any price")}</option><option value="5000"><Translate k={"Under ৳5,000"}/></option><option value="20000"><Translate k={"Under ৳20,000"}/></option><option value="50000"><Translate k={"Under ৳50,000"}/></option><option value="100000"><Translate k={"Under ৳100,000"}/></option><option value="200000"><Translate k={"Under ৳200,000"}/></option></select></div></aside>
 <section className="catalog-results"><div className="catalog-tools"><div className="inline-search"><Search size={17}/><input value={query} onChange={e=>{setQuery(e.target.value);resetPage();}} placeholder={t("Model, size, capacity or brand...")} aria-label="Filter appliances"/></div><span className="results-count">{loading?t('Loading…'):`${t('Page')} ${page} · ${products.length} ${t('results')}`}</span><select aria-label="Sort appliances" value={sort} onChange={e=>{setSort(e.target.value);resetPage();}}><option value="featured">{t("Latest")}</option><option value="price-asc">{t("Price: low to high")}</option><option value="price-desc">{t("Price: high to low")}</option><option value="name">{t("Name: A–Z")}</option></select></div>
 {products.length?<div className="product-grid">{products.map(p=><ProductCard key={p.id} product={p}/>)}</div>:<div className="empty-state">{t("No models match the selected filters. Try another search.")}</div>}{(page>1||hasMore)&&<div className="page-controls"><button disabled={page<=1||loading} onClick={()=>setPage(p=>p-1)}><ChevronLeft size={16}/> {t("Previous")}</button><span>{t('Page')} {page}</span><button disabled={!hasMore||loading} onClick={()=>setPage(p=>p+1)}>{t("Next")} <ChevronRight size={16}/></button></div>}</section></div>;
}
