/* A conservative exact-model retailer product-price extractor.
   A price reported for an out-of-stock item is historical/reference only. */
export const goodPrice = value => Number.isSafeInteger(Number(value)) && Number(value)>0 && Number(value)<=10000000;
export function tidy(html){
  return String(html).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ')
    .replace(/<\/(?:p|h\d|div|li|td|tr|section|br)>/gi,'\n').replace(/<br\s*\/?\s*>/gi,'\n')
    .replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"')
    .replace(/&#39;|&apos;/gi,"'").replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)))
    .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/[\t\u00a0 ]+/g,' ').replace(/\r/g,' ').trim();
}
function escaped(x){return x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
export function exactModel(text,model){
  if(!model||String(model).toLowerCase().trim()==='not stated')return false;
  const tokens=String(model).toUpperCase().match(/[A-Z0-9]+/g)||[];
  if(tokens.join('').length<5)return false;
  const pattern='(?:^|[^A-Z0-9])'+tokens.map(escaped).join('[^A-Z0-9]{0,6}')+'(?=$|[^A-Z0-9])';
  return new RegExp(pattern,'i').test(String(text));
}
function numeric(raw){
 const v=String(raw||'').replace(/,/g,'').replace(/[\s৳]/g,'').trim();
 return /^\d+(?:\.00?)?$/.test(v) && goodPrice(Number(v))?Number(v):null;
}
function metadata(html,key){
 for(const tag of String(html).match(/<meta\b[^>]*>/gi)||[]){
  const a={};for(const m of tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gi))a[m[1].toLowerCase()]=m[3];
  if([a.property,a.name,a.itemprop].some(x=>x?.toLowerCase()===key))return a.content||'';
 }
 return '';
}
export function extractV2(html,row){
 const text=tidy(html);
 const heading=tidy(String(html).match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||'');
 const specs=[...text.matchAll(/\b(?:Model|MPN)\s*:\s*([^\n]{1,100})/gi)].slice(0,4).map(x=>x[1]);
 if(!heading.toLowerCase().includes(String(row.brand).toLowerCase()))return {reason:'page heading does not include brand'};
 if(!exactModel(heading,row.model) && !specs.some(x=>exactModel(x,row.model)))return {reason:'exact model not established on product page'};
 // An explicit conflicting model line indicates a mismatched retailer listing.
 if(specs.some(x=>/^\s*(?!not stated)[a-z0-9][^\n]{0,90}$/i.test(x)) && !specs.some(x=>exactModel(x,row.model)) && /\bModel\s*:/i.test(text.slice(0,1500))){
  return {reason:'model spec conflicts with catalog entry'};
 }
 const availability=/\b(out of stock|discontinued|upcoming|to be announced|tba)\b/i.test(text.slice(0,4500))?'Not currently advertised as available; reference only':'Availability not verified';
 // 1. Exact-model Product JSON-LD; ignore aggregate offers and ambiguous multi-price offers.
 const seen=new Set();
 for(const match of String(html).matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  try {
   const walk=o=>{
    if(Array.isArray(o)){o.forEach(walk);return;}
    if(!o||typeof o!=='object')return;
    const types=[].concat(o['@type']||[]).map(v=>String(v).toLowerCase());
    if(types.some(t=>t==='product'||t.endsWith('/product')) && exactModel([o.name,o.model,o.mpn,o.sku].filter(Boolean).join(' '),row.model)){
     for(const offer of [].concat(o.offers||[])){
      if(!offer||typeof offer!=='object'||offer.lowPrice||offer.highPrice)continue;
      if(offer.priceCurrency&&String(offer.priceCurrency).toUpperCase()!=='BDT')continue;
      const v=numeric(offer.price);if(v)seen.add(v);
     }
    }
    for(const [k,v] of Object.entries(o))if(!['offers','image'].includes(k)&&v&&typeof v==='object')walk(v);
   };
   walk(JSON.parse(match[1]));
  }catch{}
 }
 if(seen.size===1)return {price:[...seen][0],method:'exact-model JSON-LD Product price',availability};
 // 2. Meta price on *verified* product page.
 const currency=metadata(html,'product:price:currency')||metadata(html,'og:price:currency')||'BDT';
 if(['BDT','TK'].includes(currency.toUpperCase())){
  const price=numeric(metadata(html,'product:price:amount')||metadata(html,'og:price:amount'));
  if(price)return {price,method:'exact-model product price metadata',availability};
 }
 // 3. Star Tech price prose, including pages with out-of-stock current buy panel.
 const matches=[...text.matchAll(/\bthe latest price of ([\s\S]{3,180}?) in Bangladesh is (?:BDT\s*|Tk\.?\s*)?([\d,]+)\s*৳/ig)]
   .filter(m=>exactModel(m[1],row.model)).map(m=>numeric(m[2])).filter(Boolean);
 if(matches.length && matches.every(x=>x===matches[0]))return {price:matches[0],method:'exact-model retailer description reference price',availability};
 // 4. Current headline price only; never 'regular price', comparison or cross-sells.
 const top=text.slice(0,1600);
 const current=top.match(/(?:^|\n)\s*Price\s*[:|]?\s*([\d,]+)\s*৳/i);
 if(current && !/\bPrice\s*[:|]?\s*(?:To be announced|TBA|Upcoming)/i.test(top.slice(0,500))){
  const v=numeric(current[1]);if(v)return {price:v,method:'exact-model product buy-panel price',availability};
 }
 return {reason:'no unambiguous exact-model BDT price'};
}
