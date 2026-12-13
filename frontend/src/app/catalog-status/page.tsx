/* bird-v40 localized customer interface */
import Link from 'next/link';
import {categories,getResearchProducts} from '@/lib/catalog';
import {Translate} from '@/components/presentation-preferences';
export const metadata={title:'Bangladesh appliance research coverage',robots:{index:false,follow:false}};
export default function CatalogStatus(){
 const products=getResearchProducts();
 const brands=new Set(products.map(p=>p.brand));
 const withImages=products.filter(p=>Boolean(p.image)).length;
 const discovered=products.filter(p=>p.id.startsWith('market-')).length;
 const rows=categories.map(c=>({...c,count:products.filter(p=>p.category===c.slug).length}));
 return <div className="container inner-page"><div className="page-eyebrow"><Translate k={"CATALOG OVERVIEW"}/></div>
 <h1><Translate k="Appliance catalog status"/></h1>
 <p className="page-intro"><Translate k={"Our catalog includes appliance models researched for Bangladesh. Please confirm Bird Electronics selling price, availability and warranty before ordering. Products without confirmed stock cannot be purchased online."}/></p>
 <div className="coverage-cards"><div><strong>{products.length.toLocaleString('en-BD')}</strong><span><Translate k="Research entries"/></span></div><div><strong>{discovered.toLocaleString('en-BD')}</strong><span><Translate k="Newly discovered entries"/></span></div><div><strong>{brands.size.toLocaleString('en-BD')}</strong><span><Translate k="Brand names"/></span></div><div><strong>{withImages.toLocaleString('en-BD')}</strong><span><Translate k="Third-party image references"/></span></div></div>
 <p className="coverage-note"><Translate k={"Product availability and prices are subject to confirmation by Bird Electronics. Browse the categories below to explore available models."}/></p>
 <div className="coverage-table-wrap"><table className="coverage-table"><thead><tr><th><Translate k={"Appliance category"}/></th><th><Translate k={"Model entries"}/></th><th><Translate k={"Explore"}/></th></tr></thead><tbody>{rows.map(r=><tr key={r.slug}><td>{r.emoji} <Translate k={r.title}/></td><td>{r.count.toLocaleString('en-BD')}</td><td><Link href={'/category/'+r.slug}><Translate k="View products"/></Link></td></tr>)}</tbody></table></div>
 <p className="coverage-note"><Translate k={"Listings are continuously changing; model names and price observations may become outdated. A catalog listing does not guarantee that Bird Electronics can supply the product."}/></p></div>;
}
