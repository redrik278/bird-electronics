/* bird-v40 localized customer interface */
import Link from 'next/link';
import {ArrowUpRight,ArrowRight,ShieldCheck,Truck,Headset,RefreshCcw,SlidersHorizontal,HeartHandshake} from 'lucide-react';
import {categories,listProducts,getResearchProducts} from '@/lib/catalog';
import {databaseEnabled} from '@/lib/db';
import {ProductCard,SectionHeading} from '@/components/product-card';
import {Translate} from '@/components/presentation-preferences';
import {ShopBySpace} from '@/components/shop-by-space';
import {BrandAtelier, type AtelierBrand} from '@/components/brand-atelier';
import {BirdInstantHero} from '@/components/bird-instant-hero';
import {getInstantHero} from '@/lib/bird-instant-hero';
function CategoryIcon({slug}:{slug:string}) {
  // Realistic local appliance cutouts, rendered with the page — no DOM replacement or emoji overlays.
  const imageName = ({
    refrigerators:'refrigerators-freezers',
    'water-heaters':'geysers-water-heaters',
    'rice-cookers':'rice-electric-cookers',
    blenders:'blenders-mixers',
    freezers:'deep-freezers'
  } as Record<string,string>)[slug] || slug;
  return <span className="cat-icon cat-icon-media" aria-hidden="true"><img src={`/bird-v30/icons/${imageName}.webp`} alt="" width={1024} height={1024} loading="lazy" decoding="async"/></span>;
}
/* bird-v41: immediate server-rendered hero */
// Always render against the live production configuration instead of baking in
// local or build-time environment values (which caused a stale demo notice).
export const dynamic='force-dynamic';
export default async function Home(){
 const [curated,hero]=await Promise.all([listProducts({limit:100}),getInstantHero()]);
 const selection=(slug:string,count:number)=>curated.filter(p=>p.category===slug).slice(0,count);
 // Brand navigation is derived only from models represented in the catalog; no partner claims.
 const atelierItems=getResearchProducts();
 const brandMap = new Map<string, {name:string;modelCount:number;categories:Set<string>}>();
 for (const p of atelierItems) {
  const label=String(p.brand||'').trim();
  const key=label.toLowerCase();
  if (!key || ['singer','rangs','rangs electronics','rangs electronics ltd'].includes(key)) continue;
  const entry=brandMap.get(key);
  if (entry) {entry.modelCount+=1;entry.categories.add(p.category);}
  else brandMap.set(key,{name:label,modelCount:1,categories:new Set([p.category])});
 }
 const spotlightNames=['Haier','Gree','Midea','Hisense','Samsung','Philips','Sony','LG','Walton','VISION','TCL','Xiaomi','Toshiba','Konka','Miyako'];
 const atelierBrands:AtelierBrand[]=[];
 for(const name of spotlightNames){
  const key=name.toLowerCase();
  const e=brandMap.get(key);
  if(e){atelierBrands.push({name,modelCount:e.modelCount,categorySlugs:[...e.categories]});brandMap.delete(key);}
  else if(['toshiba','konka','miyako'].includes(key)){
   atelierBrands.push({name,modelCount:0,categorySlugs:key==='miyako'?['blenders','rice-cookers']:['televisions','air-conditioners']});
  }
 }
 for(const e of [...brandMap.values()].sort((a,b)=>a.name.localeCompare(b.name))){
  atelierBrands.push({name:e.name,modelCount:e.modelCount,categorySlugs:[...e.categories]});
 }

 return <>
  {!databaseEnabled()&&<div className="demo-strip"><div className="container"><strong><Translate k="Browse our appliance catalog:"/></strong> <Translate k="Please confirm the final price, stock and warranty with Bird Electronics. Online checkout is unavailable for products without verified stock."/></div></div>}
  <div className="container home-top"><div className="hero-grid appliance-hero-grid"><BirdInstantHero slides={hero.slides} rotationSeconds={hero.rotationSeconds}/>
  <div className="side-heroes"><Link className="side-hero side-hero-top" href="/category/televisions"><div><span><Translate k={"BRILLIANT ENTERTAINMENT"}/></span><h2><Translate k="Smart TVs for"/><br/><Translate k="every space."/></h2><b><Translate k="Explore TVs"/> <ArrowUpRight size={16}/></b></div><span className="side-art side-art-media" aria-hidden="true"><img src="/bird-v30/icons/televisions.webp" alt="" width={900} height={900} loading="eager" decoding="async"/></span></Link><Link className="side-hero side-hero-bottom" href="/category/air-conditioners"><div><span><Translate k={"REFRESH YOUR SPACE"}/></span><h2><Translate k="Feel the"/><br/><Translate k="difference."/></h2><b><Translate k="Shop AC models"/> <ArrowUpRight size={16}/></b></div><span className="side-art side-art-media" aria-hidden="true"><img src="/bird-v30/icons/air-conditioners.webp" alt="" width={900} height={900} loading="eager" decoding="async"/></span></Link></div></div></div>
  <BrandAtelier brands={atelierBrands}/>
  <section className="container perks-row"><div><Truck/><span><b><Translate k="Bangladesh focused"/></b><small><Translate k="Home appliances for Bangladesh"/></small></span></div><div><ShieldCheck/><span><b><Translate k="Know the specifications"/></b><small><Translate k="Compare key features"/></small></span></div><div><Headset/><span><b><Translate k="Ask before purchase"/></b><small><Translate k="Availability must be confirmed"/></small></span></div><div><RefreshCcw/><span><b><Translate k="Better buying decisions"/></b><small><Translate k="Clear category navigation"/></small></span></div></section>
  <ShopBySpace/>
  <section className="container home-section category-section"><SectionHeading eyebrow="FIND YOUR PERFECT FIT" title="Explore home appliances"/><div className="category-grid appliance-category-grid">{categories.map(c=><a className="category-tile appliance-category-tile" href={'/category/'+c.slug} key={c.slug}><CategoryIcon slug={c.slug}/><strong><Translate k={c.title}/></strong><small><Translate k={c.caption}/></small><ArrowUpRight size={17}/></a>)}</div></section>
  <section className="container home-section"><SectionHeading eyebrow="YOUR LIVING ROOM, REIMAGINED" title="Televisions for every home" href="/category/televisions"/><div className="product-grid">{selection('televisions',8).map(p=><ProductCard key={p.id} product={p}/>)}</div></section>
  <section className="container appliance-promo"><div><span className="eyebrow"><Translate k={"CHOOSING MADE EASIER"}/></span><h2><Translate k="Not sure which appliance fits?"/></h2><p><Translate k="Start with the room, capacity and budget. Our buying guides help you compare the features that matter."/></p><Link href="/finder" className="btn btn-light"><SlidersHorizontal size={18}/> <Translate k="Open Appliance Finder"/></Link></div><span className="promo-decoration" aria-hidden="true">⌂</span></section>
  <section className="container home-section"><SectionHeading eyebrow="COMFORT MEETS EFFICIENCY" title="Cooling & laundry" href="/shop"/><div className="product-grid">{[...selection('air-conditioners',4),...selection('washing-machines',4)].map(p=><ProductCard key={p.id} product={p}/>)}</div></section>
  <section className="container home-section"><SectionHeading eyebrow="EVERYDAY KITCHEN FAVORITES" title="Make everyday cooking easier" href="/category/rice-cookers"/><div className="product-grid">{[...selection('rice-cookers',2),...selection('blenders',2),...selection('microwave-ovens',2),...selection('air-fryers',2)].map(p=><ProductCard key={p.id} product={p}/>)}</div></section>
  <section className="container newsletter"><div><span className="eyebrow"><Translate k={"MORE THAN JUST PRODUCTS"}/></span><h2><Translate k="Shop with a little more confidence."/></h2><p><Translate k="Learn how to choose the right TV size, AC capacity, washing machine and kitchen appliances before you decide."/></p></div><Link href="/guides" className="btn btn-dark"><Translate k="Read buying guides"/> <HeartHandshake size={18}/></Link></section>
 </>;
}
