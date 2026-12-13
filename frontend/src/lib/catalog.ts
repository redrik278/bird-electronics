/** Server-only product data access. Never import into a Client Component. */
import fs from 'node:fs';
import path from 'node:path';
import { db, databaseEnabled } from './db';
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
function researchIdentity(p:Product){
 if(!p.model?.trim())return '';
 const brand=p.brand.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
 const model=p.model.trim().toLowerCase().replace(/\s+/g,' ');
 const category=p.category.normalize('NFKC').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,120);
 return `${brand}|${model}|${category}`;
}
async function withMerchantContent(items:Product[]):Promise<Product[]>{
 if(!databaseEnabled()||!items.length)return items;
 const keys=[...new Set(items.filter(p=>p.catalogStatus==='research').map(researchIdentity).filter(Boolean))];
 if(!keys.length)return items;
 try{
  const rows=await db()`SELECT research_key,title,brand,model,category,short_description,full_description,
   specifications,gallery_images,image_url,image_rights_verified,badge,featured,
   seo_title,seo_description,warranty_details,delivery_notes FROM v15_products
   WHERE research_key=ANY(${keys})`;
  const overrides=new Map<string,Record<string,unknown>>();
  for(const row of rows)overrides.set(String(row.research_key),row);
  return items.map(item=>{
   if(item.catalogStatus!=='research')return item;
   const row=overrides.get(researchIdentity(item));if(!row)return item;
   const specs=(row.specifications||{}) as Record<string,string>;
   const approved=Boolean(row.image_rights_verified);
   return {...item,
    title:String(row.title||item.title),brand:String(row.brand||item.brand),
    model:String(row.model||item.model),category:(String(row.category||item.category)) as CategorySlug,
    short:String(row.short_description||item.short),
    specs:Object.keys(specs).length?specs:item.specs,
    image:approved&&row.image_url?String(row.image_url):item.image,
    gallery:approved&&Array.isArray(row.gallery_images)?row.gallery_images.filter((x:unknown)=>typeof x==='string') as string[]:undefined,
    fullDescription:String(row.full_description||''),warrantyDetails:String(row.warranty_details||''),
    deliveryNotes:String(row.delivery_notes||''),seoTitle:String(row.seo_title||''),
    seoDescription:String(row.seo_description||''),badge:String(row.badge||item.badge||'')};
  });
 }catch{return items;} // Safe fallback during migration or database downtime.
}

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

export async function listProducts(filters:CatalogFilters={}):Promise<Product[]>{
 const {category='',q='',brand='',maxPrice,sort='latest',limit=48,offset=0}=filters;
 const safeLimit=Math.min(500,Math.max(1,limit)),safeOffset=Math.max(0,offset),term=q.trim().toLowerCase();
 if(!databaseEnabled()){
  const matches=getResearchProducts().filter(p=>(!category||p.category===category)&&(!brand||p.brand.toLowerCase()===brand.toLowerCase())
  &&(!maxPrice||((p.price||p.referencePrice||0)>0&&(p.price||p.referencePrice||0)<=maxPrice))
  &&(!term||[p.title,p.brand,p.category,p.short,Object.values(p.specs).join(' ')].join(' ').toLowerCase().includes(term)));
  return sortProducts(matches,sort).slice(safeOffset,safeOffset+safeLimit);
 }
 // Live stock remains a distinct, server-validated table: research models are never saleable.
 try {
 const sql=db();const termLike=`%${q.trim()}%`;
 const counts=await sql`SELECT count(*)::integer AS total FROM products WHERE active=true AND lower(trim(brand)) !~ '^(singer|rangs)([[:space:]]|$)'
 AND (${category}='' OR category_slug=${category})
 AND (${brand}='' OR lower(brand)=lower(${brand}))
 AND (${maxPrice??null}::integer IS NULL OR price_bdt<=${maxPrice??null})
 AND (${q.trim()}='' OR title ILIKE ${termLike} OR brand ILIKE ${termLike} OR short_description ILIKE ${termLike})`;
 const realTotal=Number(counts[0]?.total||0);
 let live:Product[]=[];
 if(safeOffset<realTotal){
  const rows=await sql`SELECT id::text,slug,title,brand,category_slug AS category,price_bdt AS price,
 compare_at_bdt AS old_price,stock,featured,badge,short_description AS short,
 emoji,accent,specifications AS specs,image_url AS image
 FROM products WHERE active=true AND lower(trim(brand)) !~ '^(singer|rangs)([[:space:]]|$)'
 AND (${category}='' OR category_slug=${category})
 AND (${brand}='' OR lower(brand)=lower(${brand}))
 AND (${maxPrice??null}::integer IS NULL OR price_bdt<=${maxPrice??null})
 AND (${q.trim()}='' OR title ILIKE ${termLike} OR brand ILIKE ${termLike} OR short_description ILIKE ${termLike})
 ORDER BY
 CASE WHEN ${sort}='price-asc' THEN price_bdt END ASC NULLS LAST,
 CASE WHEN ${sort}='price-desc' THEN price_bdt END DESC NULLS LAST,
 CASE WHEN ${sort}='name' THEN title END ASC NULLS LAST,
 created_at DESC
 LIMIT ${safeLimit} OFFSET ${safeOffset}`;
  live=rows.map(rowToProduct);
 }
 if(live.length>=safeLimit)return live;
 // Independent research reference catalog appended after genuine Bird stock products.
 const refOffset=Math.max(0,safeOffset-realTotal);
 const matches=getResearchProducts().filter(p=>(!category||p.category===category)&&(!brand||p.brand.toLowerCase()===brand.toLowerCase())
  &&(!maxPrice||((p.referencePrice||0)>0&&(p.referencePrice||0)<=maxPrice))
  &&(!term||[p.title,p.brand,p.category,p.short,Object.values(p.specs).join(' ')].join(' ').toLowerCase().includes(term)));
 return live.concat(await withMerchantContent(sortProducts(matches,sort).slice(refOffset,refOffset+safeLimit-live.length)));
 } catch (error) {
  // Serve reference-only models rather than crash customer product browsing.
  // No unverified model becomes purchasable through this fallback.
  console.error('Catalog database lookup failed; reference-only fallback used',error instanceof Error?error.name:'unknown');
  const matches=getResearchProducts().filter(p=>(!category||p.category===category)&&(!brand||p.brand.toLowerCase()===brand.toLowerCase())
   &&(!maxPrice||((p.referencePrice||0)>0&&(p.referencePrice||0)<=maxPrice))
   &&(!term||[p.title,p.brand,p.category,p.short,Object.values(p.specs||{}).join(' ')].join(' ').toLowerCase().includes(term)));
  return sortProducts(matches,sort).slice(safeOffset,safeOffset+safeLimit);
 }
}
export async function getProduct(slug:string):Promise<Product|undefined>{
 // Never make browsing a research model depend on a healthy inventory DB.
 // Selling eligibility is checked separately by v15 checkout against verified stock.
 const reference=getResearchProducts().find(p=>p.slug===slug);
 if(!databaseEnabled())return reference;
 try {
  const rows=await db()`SELECT id::text,slug,title,brand,category_slug AS category,price_bdt AS price,compare_at_bdt AS old_price,stock,featured,badge,short_description AS short,emoji,accent,specifications AS specs,image_url AS image FROM products WHERE slug=${slug} AND active=true AND lower(trim(brand)) !~ '^(singer|rangs)([[:space:]]|$)' LIMIT 1`;
  if(rows[0])return rowToProduct(rows[0]);
  return reference?(await withMerchantContent([reference]))[0]:undefined;
 } catch (error) {
  console.error('Product catalog database lookup failed; research fallback used',error instanceof Error?error.name:'unknown');
  return reference;
 }
}

function rowToProduct(r:Record<string,unknown>):Product{
 return {id:String(r.id),slug:String(r.slug),title:String(r.title),brand:String(r.brand),category:String(r.category) as CategorySlug,price:Number(r.price),oldPrice:r.old_price==null?undefined:Number(r.old_price),stock:Number(r.stock),featured:Boolean(r.featured),badge:r.badge?String(r.badge):undefined,short:String(r.short??''),emoji:String(r.emoji??'📦'),accent:String(r.accent??'#e3edf2'),specs:(r.specs??{}) as Record<string,string>,image:r.image?String(r.image):undefined,catalogStatus:'store'};
}

/** Live storefront brands plus research-only brands, both filtered by category. */
export async function getCatalogBrands(category=''):Promise<string[]>{
 const names=new Set(getResearchBrands(category));
 if(databaseEnabled()){
  try { const rows=await db()`SELECT DISTINCT brand FROM products WHERE active=true
   AND lower(trim(brand)) !~ '^(singer|rangs)([[:space:]]|$)'
   AND (${category}='' OR category_slug=${category})`;
  for(const row of rows){const name=String(row.brand||'');if(name&&brandAllowed(name))names.add(name);}
  } catch { /* Research brands remain available during DB interruptions. */ }
 }
 return [...names].sort((a,b)=>a.localeCompare(b));
}
