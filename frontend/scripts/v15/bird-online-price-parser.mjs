// Price extraction from product-specific Bangladesh retailer HTML. No external dependencies.
export const positivePrice = n => Number.isSafeInteger(Number(n)) && Number(n) > 0 && Number(n) <= 10_000_000;
export const cleanModel = x => String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export function hasModel(haystack, model) {
  if (!model || String(model).trim().toLowerCase() === 'not stated') return false;
  const normalized = cleanModel(model), text = cleanModel(haystack);
  if (normalized.length < 5) return false;
  return text.includes(normalized);
}
export function plainText(html) {
  return String(html).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ')
    .replace(/<\/(?:p|h\d|div|li|td|tr|section|br)>/gi,'\n')
    .replace(/<[^>]*>/g,' ')
    .replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&')
    .replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'")
    .replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)))
    .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)))
    .replace(/[\u00a0\t ]+/g,' ').replace(/\r/g,' ');
}
function oneNumber(raw) {
  const str = String(raw || '').replace(/,/g,'').trim();
  if (!/^\d+(?:\.00?)?$/.test(str)) return null;
  const v=Number(str); return positivePrice(v) ? v : null;
}
function attr(html, key) {
  // Only product metadata. Do not use generic product tiles in recommendations.
  for (const tag of html.match(/<meta\b[^>]*>/gi)||[]) {
    const attrs={}; for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gi)) attrs[m[1].toLowerCase()]=m[3];
    if ([attrs.property,attrs.name,attrs.itemprop].some(x=>x?.toLowerCase()===key)) return attrs.content||'';
  }
  return '';
}
export function extractProductPrice(html, row) {
  const text=plainText(html);
  const heading=plainText((String(html).match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)||[])[1]||'');
  const modelLines=[...text.matchAll(/\bModel\s*:\s*([^\n]{1,90})/gi)].slice(0,5).map(x=>x[1]);
  if (!hasModel([heading,...modelLines].join(' '), row.model)) return {reason:'product heading/model does not match exact catalog model'};
  if (!text.toLowerCase().includes(String(row.brand).toLowerCase())) return {reason:'brand not found on page'};
  const outOfStock=/\bOut\s*Of\s*Stock\b/i.test(text.slice(0,20000));
  const isStartech = new URL(row.sourceUrl).hostname.toLowerCase()==='www.startech.com.bd';
  if (isStartech) {
    const regex=/\bthe\s+latest\s+price\s+of\s+([\s\S]{4,220}?)\s+in\s+Bangladesh\s+is\s+(?:BDT\s*|Tk\.?\s*)?([\d,]+)\s*৳/ig;
    const candidates=[];
    for(const m of text.matchAll(regex)) {
      if (hasModel(m[1],row.model)) {
        const price=oneNumber(m[2]);if(price)candidates.push(price);
      }
    }
    if (candidates.length && candidates.every(x=>x===candidates[0]))
      return {price:candidates[0],method:'model-specific retailer price statement',availabilityNote:outOfStock?'Retailer page marks out of stock; this is a reference price only':'Availability not verified'};
    // Don't extract another product tile, discounted comparator, or ambiguous header amount.
    return {reason:'no unambiguous exact-model price statement'};
  }
  // Official Walton pages: exact product heading and structured Product price or product price meta.
  const currency = attr(html,'product:price:currency')||attr(html,'og:price:currency')||'BDT';
  if(!['BDT','TK'].includes(currency.toUpperCase())) return {reason:'non-BDT currency'};
  const raw=attr(html,'product:price:amount')||attr(html,'og:price:amount');
  const price=oneNumber(raw);
  if(price) return {price,method:'product price metadata',availabilityNote:'Availability not verified'};
  const prices=[];
  for(const m of String(html).matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
    try{
      function visit(x) {
        if(Array.isArray(x)){for(const e of x)visit(e);return;}
        if(!x||typeof x!=='object')return;
        if([].concat(x['@type']||[]).some(t=>String(t).toLowerCase()==='product')&&hasModel([x.name,x.model,x.mpn,x.sku].join(' '),row.model)){
          for(const offer of [].concat(x.offers||[])){
            if(offer?.priceCurrency&&String(offer.priceCurrency).toUpperCase()!=='BDT')continue;
            const v=oneNumber(offer?.price);if(v)prices.push(v);
          }
        }
        for(const [key,v] of Object.entries(x)){if(key!=='offers'&&v&&typeof v==='object')visit(v);}
      }
      visit(JSON.parse(m[1]));
    }catch{}
  }
  if(prices.length&&prices.every(x=>x===prices[0]))return {price:prices[0],method:'exact-model structured Product offer',availabilityNote:'Availability not verified'};
  return {reason:'no unambiguous exact-model BDT price'};
}
