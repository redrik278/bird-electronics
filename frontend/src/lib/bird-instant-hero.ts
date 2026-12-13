import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {assetUrl} from '@/lib/asset-base';
import {listProducts} from '@/lib/catalog';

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
 return assetUrl(`/bird-v17-2/icons/${known.includes(category)?category:'televisions'}.webp`);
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
 try{
  const products=await listProducts({limit:12});
  const photos=products.filter(product=>product.catalogStatus==='store'&&product.image).slice(0,4);
  if(photos.length){
   const productSlides:InstantHeroSlide[]=photos.map(product=>({
    id:product.id,label:product.title,eyebrow:product.brand,description:product.short||product.brand,
    href:'/product/'+product.slug,image:product.image||null,alt:product.title,imageLabel:'Product image',kind:'product'
   }));
   const extras=categorySlides(settings.categories).slice(0,Math.max(1,5-productSlides.length));
   return {rotationSeconds:settings.seconds,slides:[...productSlides,...extras]};
  }
 }catch{/* Category slides still render when the catalog API is quiet. */}
 return {rotationSeconds:settings.seconds,slides:categorySlides(settings.categories)};
}
