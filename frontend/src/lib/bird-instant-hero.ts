import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {databaseEnabled,db} from '@/lib/db';
import {readHeroCacheManifest,resolveHeroPhoto} from '@/lib/bird-hero-photo.mjs';

/** Server-side first paint for the homepage hero: no hydration-time DOM swap or client fetch. */
export type InstantHeroSlide={
  id:string;
  label:string;
  eyebrow:string;
  description:string;
  href:string;
  image:string|null;
  alt:string;
  imageLabel:string;
  kind:'product'|'category';
};

const defaultCategoryOrder=['televisions','air-conditioners','washing-machines','refrigerators-freezers','blenders-mixers'];
const categoryLabels:Record<string,string>={
 'televisions':'Televisions','air-conditioners':'Air Conditioners','washing-machines':'Washing Machines',
 'refrigerators-freezers':'Refrigerators & Freezers','blenders-mixers':'Blenders & Mixers',
 'refrigerators':'Refrigerators & Freezers','freezers':'Refrigerators & Freezers'
};
/** Category illustrations are already part of the installed website.
 * Never show a generic appliance photograph as a named model's own photo. */
function categoryIllustration(category:string){
 const known=['televisions','air-conditioners','washing-machines','refrigerators-freezers','blenders-mixers'];
 return `/bird-v17-2/icons/${known.includes(category)?category:'televisions'}.webp`;
}
const categorySlides=(categories:string[]):InstantHeroSlide[]=>categories.slice(0,5).map(category=>({
 id:'category-'+category,label:categoryLabels[category]||category,eyebrow:'Explore our collections',
 description:'Discover appliances for your home, with options for every room.',
 href:'/category/'+category,image:categoryIllustration(category),
 alt:`Category illustration for ${categoryLabels[category]||category}; not an individual product photograph`,
 imageLabel:'Category illustration',kind:'category' as const
}));
function config(){
 try{
  const raw=JSON.parse(readFileSync(join(process.cwd(),'public','bird-v17','featured.json'),'utf8'));
  const requested=Array.isArray(raw.categoryOrder)?raw.categoryOrder.filter((s:unknown):s is string=>typeof s==='string'&&defaultCategoryOrder.includes(s)).slice(0,5):[];
  return {
   ids:Array.isArray(raw.productIds)?raw.productIds.filter((id:unknown)=>typeof id==='string').slice(0,20) as string[]:[],
   categories:requested.length?requested:defaultCategoryOrder,
   seconds:Number.isFinite(Number(raw.rotationSeconds))?Math.max(4,Math.min(20,Number(raw.rotationSeconds))):6
  };
 }catch{return {ids:[] as string[],categories:defaultCategoryOrder,seconds:6};}
}
export async function getInstantHero():Promise<{slides:InstantHeroSlide[];rotationSeconds:number}>{
 const settings=config();
 const root=process.cwd();
 const cached=readHeroCacheManifest(root);
 if(databaseEnabled()){
  try{
   const rows=await db()`SELECT id::text,title,brand,model,category,image_url
      FROM v15_products WHERE active=TRUE AND stock_available>0 AND price_bdt>0
        AND image_rights_verified AND warranty_verified AND supplier_verified
        AND image_url IS NOT NULL AND BTRIM(image_url)<>''
      ORDER BY CASE WHEN image_url LIKE '/uploads/bird-products/%' THEN 0 ELSE 1 END, brand,title LIMIT 150`;
   const withPhotos=[...rows].filter(row=>Boolean(resolveHeroPhoto(root,row.image_url,cached)));
   if(withPhotos.length){
    const selected=withPhotos.sort((a,b)=>{
     const aidx=settings.ids.indexOf(String(a.id)),bidx=settings.ids.indexOf(String(b.id));
     return (aidx===-1?100:aidx)-(bidx===-1?100:bidx);
    }).slice(0,4);
    const productSlides:InstantHeroSlide[]=selected.map(row=>{
     const label=String(row.title||'Home appliance');
     const photo=resolveHeroPhoto(root,row.image_url,cached)!;
     return {id:String(row.id),label,eyebrow:'Approved store inventory',
      description:String(row.brand||'Bird Electronics')+(row.model?' · '+String(row.model):''),
      href:'/v15-checkout',image:photo,alt:`Product image: ${label}`,
      imageLabel:'Product image',kind:'product' as const};
    });
    const extras=categorySlides(settings.categories).slice(0,Math.max(1,5-productSlides.length));
    return {rotationSeconds:settings.seconds,slides:[...productSlides,...extras]};
   }
  }catch{/* A failed database connection still renders an immediate, honest category hero. */}
 }
 return {rotationSeconds:settings.seconds,slides:categorySlides(settings.categories)};
}
