/* bird-v40 localized customer interface */
import {notFound} from 'next/navigation';
import type {Metadata} from 'next';
import {categories,listProducts} from '@/lib/catalog';
import {CatalogGrid} from '@/components/catalog-grid';
import {unstable_cache} from 'next/cache';
import {Translate} from '@/components/presentation-preferences';
// Category listings contain public catalog data only. Cache the first page briefly;
// checkout always rechecks live prices and availability against PostgreSQL.
export const dynamic='force-dynamic';
const cachedCategoryProducts=unstable_cache(
  async (slug:string,query:string,maxPrice?:number)=>listProducts({category:slug,q:query,limit:24,maxPrice}),
  ['bird-category-list-v28'],
  {revalidate:45}
);
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{const {slug}=await params;const c=categories.find(x=>x.slug===slug);return {title:c?c.title:'Appliance category'};}
export default async function CategoryPage({params,searchParams}:{params:Promise<{slug:string}>,searchParams:Promise<{q?:string;maxPrice?:string}>}){
 const {q='',maxPrice=''}=await searchParams;
 const {slug}=await params;const c=categories.find(x=>x.slug===slug);if(!c)notFound();
 const products=await cachedCategoryProducts(slug,q.slice(0,100),Number(maxPrice)||undefined);
 return <div className="container inner-page"><div className="page-eyebrow"><Translate k={"SHOP BY APPLIANCE"}/></div><h1>{c.emoji} <Translate k={c.title}/></h1><p className="page-intro"><Translate k={c.caption}/>। <Translate k="Compare models and explore currently researched listings available in Bangladesh. Check Bird Electronics pricing and availability before ordering."/></p><CatalogGrid products={products} initialCategory={slug} initialQuery={q.slice(0,100)} initialMax={maxPrice}/></div>;
}
