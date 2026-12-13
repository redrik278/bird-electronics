/* bird-v40 localized customer interface */
import type {Metadata} from 'next';
import {listProducts} from '@/lib/catalog';
import {CatalogGrid} from '@/components/catalog-grid';
import {Translate} from '@/components/presentation-preferences';
export const metadata:Metadata={title:'Home appliances in Bangladesh'};
export const dynamic='force-dynamic';
export default async function Shop({searchParams}:{searchParams:Promise<{q?:string;maxPrice?:string;brand?:string}>}){
 const {q='',maxPrice='',brand=''}=await searchParams;
 const products=await listProducts({limit:24,q:q.slice(0,100),brand:brand.slice(0,80),maxPrice:Number(maxPrice)||undefined});
 return <div className="container inner-page"><div className="page-eyebrow"><Translate k={"BIRD ELECTRONICS · BANGLADESH APPLIANCE RESEARCH"}/></div><h1><Translate k="Discover your next home essential."/></h1><p className="page-intro"><Translate k="Browse model-level research listings across TVs, ACs, washers and kitchen appliances. Prices are market references, not Bird Electronics offers, until our own inventory is confirmed."/></p><CatalogGrid products={products} initialQuery={q.slice(0,100)} initialMax={maxPrice} initialBrand={brand.slice(0,80)}/></div>;
}
