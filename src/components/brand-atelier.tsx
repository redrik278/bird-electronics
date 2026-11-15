'use client';

import Image from 'next/image';
import Link from 'next/link';
import {useMemo, useState, type CSSProperties} from 'react';
import {ArrowRight, ArrowUpRight, ChevronDown, Sparkles, CheckCircle2} from 'lucide-react';
import {usePreferences} from './presentation-preferences';
import {bird14BrandLogos} from './brand-logo-assets-v14';
import {bird142AdditionalLogos} from './brand-logo-assets-v14_2';
import {bird143AdditionalLogos} from './brand-logo-assets-v14_3';
import {bird144RepairLogos} from './brand-logo-assets-v14_4';
import {bird145MissingLogos} from './brand-logo-assets-v14_5';
import {bird146VerifiedLogos} from './brand-logo-assets-v14_6';
import {bird147FinalFourLogos} from './brand-logo-assets-v14_7';

// All artwork lives on the Bird Electronics domain; no external logo requests in the browser.
const logoAssets:Record<string,string>={...bird14BrandLogos,...bird142AdditionalLogos,...bird143AdditionalLogos};
// Invalid/misidentified previous images are not displayed unless a new source-verified
// manufacturer asset was downloaded. Previously approved marks stay unchanged.
const suspectLegacyArtwork = new Set(['oraimo','tefal','panasonic','haier','philips','midea','sony']);
function logoForBrand(key:string){
 if(bird147FinalFourLogos[key]) return bird147FinalFourLogos[key];
 if(bird146VerifiedLogos[key]) return bird146VerifiedLogos[key];
 if(bird145MissingLogos[key]) return bird145MissingLogos[key];
 if(bird144RepairLogos[key]) return bird144RepairLogos[key];
 if(suspectLegacyArtwork.has(key)) return undefined;
 if(bird143AdditionalLogos[key]) return bird143AdditionalLogos[key];
 return logoAssets[key];
}

export type AtelierBrand = {name:string; modelCount:number; categorySlugs:string[]};
type Filter='all'|'entertainment'|'cooling'|'kitchen'|'care';
const filters:Filter[]=['all','entertainment','cooling','kitchen','care'];
const categories:Record<Exclude<Filter,'all'>,string[]>={
 entertainment:['televisions'],
 cooling:['air-conditioners','refrigerators','freezers','fans','air-coolers','air-purifiers'],
 kitchen:['blenders','rice-cookers','microwave-ovens','air-fryers','induction-cookers','electric-kettles','dishwashers','coffee-makers','food-processors','electric-ovens'],
 care:['washing-machines','electric-irons','vacuum-cleaners','water-purifiers','water-heaters','hair-dryers'],
};
const featured=['haier','gree','midea','hisense','samsung','philips','sony','lg','walton','vision','tcl','xiaomi','toshiba','beko','bosch','daikin','sharp','panasonic'];
const tones:Record<string,string>={haier:'#06709d',gree:'#2866b4',midea:'#047ca8',hisense:'#06958c',samsung:'#122c99',philips:'#1551bd',sony:'#1a344b',lg:'#ae1744',walton:'#174ca3',vision:'#c93938',tcl:'#db272e',xiaomi:'#fd6912',toshiba:'#d8262a',beko:'#0a91cf',bosch:'#cc152c',daikin:'#0785c3',panasonic:'#24498d',sharp:'#df242c'};
function matches(brand:AtelierBrand,filter:Filter){return filter==='all'||brand.categorySlugs.some(c=>categories[filter].includes(c));}
function wordmark(name:string){return name.toLowerCase()==='vision'?'VISION':name;}
function BrandImage({brand,large=false}:{brand:AtelierBrand;large?:boolean}){
 const key=brand.name.toLowerCase().trim();
 const src=logoForBrand(key);
 const [failed,setFailed]=useState('');
 if(src && failed!==src){return <Image src={src} alt={`${brand.name} brand logo`} width={720} height={240}
   unoptimized loading={large?'eager':'lazy'} onError={()=>setFailed(src)}
   className={'be14-mark'+(large?' be14-mark-hero':'')}/>;}
 return <span className={'be14-lettermark'+(large?' be14-lettermark-hero':'')}>{wordmark(brand.name)}</span>;
}
function BrandCard({brand,highlight,english,wideMobile=false}:{brand:AtelierBrand;highlight:(name:string)=>void;english:boolean;wideMobile?:boolean}){
 const tone=tones[brand.name.toLowerCase()]??'#176c84';
 const body=<>
  <div className="be14-card-logo"><BrandImage brand={brand}/></div>
  <div className="be14-card-footer"><span>{brand.modelCount>0?(english?'Explore products':'পণ্য দেখুন'):(english?'Coming soon':'শীঘ্রই আসছে')}</span><ArrowUpRight size={17} aria-hidden="true"/></div>
 </>;
 const shared={className:'be14-card'+(wideMobile?' be14-fill-mobile':''),style:{'--be14-tone':tone} as CSSProperties,
  onMouseEnter:()=>highlight(brand.name),onFocus:()=>highlight(brand.name)};
 // Use a native link for every brand tile so mouse, keyboard and touch always navigate.
 // A brand with no current models opens the filtered shop's empty state instead of a dead button.
 return <a {...shared} href={'/shop?brand='+encodeURIComponent(brand.name)} aria-label={`Browse ${brand.name} products`}>{body}</a>;
}
export function BrandAtelier({brands}:{brands:AtelierBrand[]}){
 const {language}=usePreferences();const english=language!=='bn';
 const [filter,setFilter]=useState<Filter>('all');
 const [opened,setOpened]=useState(false);
 const [spotlight,setSpotlight]=useState('VISION');
 const filtered=useMemo(()=>brands.filter(b=>matches(b,filter)),[brands,filter]);
 // Feature familiar brands first. All other catalog brands receive the same card design,
 // even when the exact trademark artwork is not yet available from the manufacturer.
 const withArt=filtered.filter(b=>Boolean(logoForBrand(b.name.toLowerCase().trim())));
 const curated=withArt.filter(b=>featured.includes(b.name.toLowerCase()));
 const selected=[...curated,...withArt.filter(b=>!curated.includes(b)),...filtered.filter(b=>!withArt.includes(b))].slice(0,12);
 const rowCount=Math.ceil(selected.length/4);
 const rowBase=rowCount?Math.floor(selected.length/rowCount):0;
 const rowRemainder=rowCount?selected.length%rowCount:0;
 // Pure row partition: no render-time mutation (React Hooks immutability rule).
 const featuredRows=Array.from({length:rowCount},(_,index)=>{
  const count=rowBase+(index<rowRemainder?1:0);
  const start=index*rowBase+Math.min(index,rowRemainder);
  return selected.slice(start,start+count);
 });
 const selectedKeys=new Set(selected.map(b=>b.name.toLowerCase()));
 const remainingBrands=filtered.filter(b=>!selectedKeys.has(b.name.toLowerCase()));
 const current=filtered.find(b=>b.name.toLowerCase()===spotlight.toLowerCase())??selected[0];
 const copy=english?{
  kicker:'BIRD ELECTRONICS  /  BRAND GALLERY', title:'Explore the brands you love',desc:'Trusted names, beautifully presented. Browse the models that fit your home.',
  tabs:{all:'All brands',entertainment:'Entertainment',cooling:'Cooling',kitchen:'Kitchen',care:'Home care'},
  spotlight:'THE BRAND SPOTLIGHT',models:'Explore models',soon:'Coming soon',listed:'listed models',
  more:'Explore all brands',less:'Show fewer brands',others:'More brands to explore',
  disclosure:'Original logos are shown when verified; other brands use readable names. No dealership or stock authorization is implied.',all:'Shop all appliances',empty:'Brand artwork will appear here when verified.',
 }:{
  kicker:'BIRD ELECTRONICS / ব্র্যান্ড গ্যালারি',title:'পছন্দের ব্র্যান্ড খুঁজে নিন',desc:'আপনার ঘরের জন্য উপযুক্ত ব্র্যান্ড ও মডেল সহজেই খুঁজুন।',
  tabs:{all:'সব ব্র্যান্ড',entertainment:'বিনোদন',cooling:'কুলিং',kitchen:'রান্নাঘর',care:'হোম কেয়ার'},
  spotlight:'নির্বাচিত ব্র্যান্ড',models:'মডেলগুলো দেখুন',soon:'শীঘ্রই আসছে',listed:'তালিকাভুক্ত মডেল',
  more:'সব ব্র্যান্ড দেখুন',less:'কম ব্র্যান্ড দেখুন',others:'আরও ব্র্যান্ড দেখুন',
  disclosure:'যাচাই করা লোগো থাকলে দেখানো হয়, অন্যথায় নাম। অনুমোদিত ডিলারশিপ বা স্টক নিশ্চিত নয়।',all:'সব পণ্য দেখুন',empty:'যাচাই করা লোগো এখানে দেখানো হবে।',
 };
 return <section className="container be14" aria-labelledby="be14-title">
  <header className="be14-heading"><div><p className="be14-eyebrow"><Sparkles size={15} aria-hidden="true"/>{copy.kicker}</p><h2 id="be14-title">{copy.title}</h2><p className="be14-description">{copy.desc}</p></div><div className="be14-signature" aria-hidden="true">BE<span>THE BRAND EDIT</span></div></header>
  <div className="be14-filters" role="group" aria-label={english?'Brand category filter':'ব্র্যান্ড বিভাগ নির্বাচন'}>
   {filters.filter(f=>f==='all'||brands.some(b=>matches(b,f))).map(f=><button key={f} type="button" aria-pressed={filter===f} className={filter===f?'is-selected':''} onClick={()=>setFilter(f)}>{copy.tabs[f]}</button>)}
  </div>
  {current&&selected.length>0?<div className="be14-stage">
   <article className="be14-spotlight" style={{'--be14-tone':tones[current.name.toLowerCase()]??'#087f8d'} as CSSProperties}>
    <span className="be14-spotlight-tag"><span className="be14-pulse"/>{copy.spotlight}</span>
    <div className="be14-spotlight-logo"><BrandImage key={current.name} brand={current} large/></div>
    <div className="be14-spotlight-bottom"><span>{current.modelCount>0?`${current.modelCount} ${copy.listed}`:copy.soon}</span>
     <h3>{current.name}</h3>
     <a href={'/shop?brand='+encodeURIComponent(current.name)}>{copy.models}<ArrowUpRight size={17} aria-hidden="true"/></a>
    </div>
   </article>
   <div className="be14-feature-grid" aria-label={english?'Featured brands':'নির্বাচিত ব্র্যান্ড'}>{featuredRows.map((row,index)=><div className="be14-feature-row" key={index}>{row.map(b=><BrandCard key={b.name.toLowerCase()} brand={b} english={english} highlight={setSpotlight} wideMobile={selected.length%2===1&&b===selected[selected.length-1]}/>)}</div>)}</div>
  </div>:<div className="be14-empty">{copy.empty}</div>}
  {opened&&remainingBrands.length>0&&<section className="be14-more" aria-label={copy.others}>
    <div className="be14-more-header"><h3>{copy.others}</h3><span>{remainingBrands.length}</span></div>
    <div className="be14-more-grid">{remainingBrands.map(b=><BrandCard key={b.name.toLowerCase()} brand={b} english={english} highlight={setSpotlight}/>)}</div>
  </section>}
  {remainingBrands.length>0&&<div className="be14-toggle"><button type="button" aria-expanded={opened} onClick={()=>setOpened(v=>!v)}>{opened?copy.less:`${copy.more} (${filtered.length})`}<ChevronDown size={17} className={opened?'rotated':''} aria-hidden="true"/></button></div>}
  <footer className="be14-footer"><span><CheckCircle2 size={16} aria-hidden="true"/>{copy.disclosure}</span><Link href="/shop">{copy.all}<ArrowRight size={17} aria-hidden="true"/></Link></footer>
 </section>;
}
