/** Server-only product data access. Never import into a Client Component. */
import fs from 'node:fs';
import path from 'node:path';
import { backendApiUrl } from './api-base';
import { categories, demoProducts, brandAllowed } from './catalog-shared';
import type { Product, CategorySlug } from './catalog-shared';
export { categories, demoProducts, taka } from './catalog-shared';
export type { Product, CategorySlug } from './catalog-shared';

export type CatalogFilters = {category?:string;q?:string;sort?:string;brand?:string;maxPrice?:number;limit?:number;offset?:number};
const extraPath=path.join(process.cwd(),'research','catalog','discovered-products.json');
let cache:{mtime:number;items:Product[]}|undefined;
/** Only these customer-facing fields may leave the server. Internal provenance stays private. */
function toPublicResearch(record:Product):Product{
 return {id:String(record.id),slug:record.slug,title:record.title,brand:record.brand,
 category:record.category,price:0,stock:0,featured:false,catalogStatus:'research',
 short:String(record.short||''),emoji:String(record.emoji||'📦'),accent:String(record.accent||'#e3edf2'),
 specs:record.specs||{},image:record.image,model:record.model,referencePrice:record.referencePrice,badge:record.badge};
}

export function getResearchProducts():Product[]{
 let mtime=-1;
 try{mtime=fs.statSync(extraPath).mtimeMs;}catch{return demoProducts.map(toPublicResearch);}
 if(cache?.mtime===mtime)return cache.items;
 try{
  const raw=JSON.parse(fs.readFileSync(extraPath,'utf8'));
  if(!Array.isArray(raw))throw new Error('Expected array');
  const keys=new Set<string>();
  const items:Product[]=[];
  for(const record of [...demoProducts,...raw]){
   if(!record||typeof record!=='object'||!brandAllowed(String(record.brand||''))||typeof record.slug!=='string'||!record.slug.match(/^[a-z0-9-]{5,120}$/))continue;
   const key=(String(record.brand||'')+'|'+String(record.model||record.slug||'')).toLowerCase().replace(/[^a-z0-9|]/g,'');
   if(keys.has(key))continue;keys.add(key);
   if(typeof record.title!=='string'||record.title.length<5)continue;
   if(!categories.some(c=>c.slug===record.category))continue;
   items.push(toPublicResearch(record));
  }
  cache={mtime,items};return items;
 }catch(error){console.error('Research index unreadable; retaining seed catalog',error);return demoProducts.map(toPublicResearch);}
}

/** Match the public research reference to its merchant-owned v15 row by ORIGINAL research identity.
 * The returned object intentionally retains its research status (and cannot become a purchasable
 * legacy product simply because an admin edited descriptive content). Never expose supplier data. */
function sortProducts(items:Product[],sort?:string){
 if(sort==='price-asc')return items.sort((a,b)=>(a.price||a.referencePrice||Number.MAX_SAFE_INTEGER)-(b.price||b.referencePrice||Number.MAX_SAFE_INTEGER));
 if(sort==='price-desc')return items.sort((a,b)=>(b.price||b.referencePrice||0)-(a.price||a.referencePrice||0));
 if(sort==='name')return items.sort((a,b)=>a.title.localeCompare(b.title));
 return items;
}
export function getResearchBrands(category=''){
 return Array.from(new Set(getResearchProducts().filter(p=>(!category||p.category===category)&&brandAllowed(p.brand)).map(p=>p.brand)))
 .filter(Boolean).sort((a,b)=>a.localeCompare(b));
}

function fromApiProduct(row:Record<string,unknown>):Product{
 return {id:String(row.id),slug:String(row.slug),title:String(row.title),brand:String(row.brand),category:String(row.category) as CategorySlug,price:Number(row.price),oldPrice:row.oldPrice==null?undefined:Number(row.oldPrice),stock:Number(row.stock),featured:Boolean(row.featured),badge:row.badge?String(row.badge):undefined,short:String(row.short??''),emoji:String(row.emoji??'📦'),accent:String(row.accent??'#e3edf2'),specs:(row.specs??{}) as Record<string,string>,image:row.image?String(row.image):undefined,catalogStatus:'store'};
}
async function listFromApi(filters:CatalogFilters):Promise<Product[]>{
 const {category='',q='',brand='',maxPrice,sort='latest',limit=48,offset=0}=filters;
 const safeLimit=Math.min(60,Math.max(1,limit)),safeOffset=Math.max(0,offset);
 const params=new URLSearchParams({page:String(Math.floor(safeOffset/safeLimit)+1),limit:String(safeLimit),sort:sort||'latest',q:q.slice(0,100),category:category.slice(0,50),brand:brand.slice(0,50)});
 if(maxPrice&&maxPrice>0)params.set('maxPrice',String(maxPrice));
 const response=await fetch(`${backendApiUrl()}/api/products?${params}`,{cache:'no-store'});
 if(!response.ok)throw new Error('Catalog API unavailable');
 const body=await response.json() as {products?:Record<string,unknown>[]};
 return (body.products||[]).map(fromApiProduct);
}
export async function listProducts(filters:CatalogFilters={}):Promise<Product[]>{
 const {category='',q='',brand='',maxPrice,sort='latest',limit=48,offset=0}=filters;
 const safeLimit=Math.min(500,Math.max(1,limit)),safeOffset=Math.max(0,offset),term=q.trim().toLowerCase();
 if(backendApiUrl()){
  try{return await listFromApi(filters);}catch(error){console.error('Sellable catalog API unavailable',error instanceof Error?error.message:'unknown');return [];}
 }
 const matches=getResearchProducts().filter(p=>(!category||p.category===category)&&(!brand||p.brand.toLowerCase()===brand.toLowerCase())
  &&(!maxPrice||((p.price||p.referencePrice||0)>0&&(p.price||p.referencePrice||0)<=maxPrice))
  &&(!term||[p.title,p.brand,p.category,p.short,Object.values(p.specs).join(' ')].join(' ').toLowerCase().includes(term)));
 return sortProducts(matches,sort).slice(safeOffset,safeOffset+safeLimit);
}
export async function getProduct(slug:string):Promise<Product|undefined>{
 if(backendApiUrl()){
  try{
   const response=await fetch(`${backendApiUrl()}/api/products/${encodeURIComponent(slug)}`,{cache:'no-store'});
   if(response.status===404)return undefined;
   if(!response.ok)return undefined;
   return fromApiProduct(await response.json() as Record<string,unknown>);
  }catch(error){console.error('Product API unavailable',error instanceof Error?error.message:'unknown');return undefined;}
 }
 return getResearchProducts().find(p=>p.slug===slug);
}

/** Brands for the shop filters. The API list is used when the storefront is pointed at FastAPI. */
export async function getCatalogBrands(category=''):Promise<string[]>{
 if(backendApiUrl()){
  try{
   const response=await fetch(`${backendApiUrl()}/api/products/brands?category=${encodeURIComponent(category)}`,{cache:'no-store'});
   if(!response.ok)return [];
   const body=await response.json() as {brands?:string[]};
   return body.brands||[];
  }catch{return [];}
 }
 return getResearchBrands(category);
}
