/** Bird Electronics: source-backed Bangladesh reference-price search v2.
 * Reads the CURRENT database (after v1), so already-priced products are skipped.
 * Never changes active/stock/approval columns or payment configuration.
 */
import fs from 'node:fs';
import path from 'node:path';
import {readCatalog} from './_shared.mjs';
import {prepareResearchCatalog} from '../../src/lib/v15/catalog-core.mjs';
import {getDb,closeDb} from '../../src/lib/v15/db.mjs';
import {extractV2,exactModel,goodPrice} from './bird-online-price-v2-parser.mjs';

const apply=process.argv.includes('--apply');
const offline=process.argv.includes('--offline');
const option=(name,defaultValue)=>{
  const v=process.argv.find(a=>a.startsWith('--'+name+'='));
  if(!v)return defaultValue;
  const n=Number(v.slice(name.length+3));
  if(!Number.isSafeInteger(n)||n<0||n>500)throw new Error('Invalid '+name);
  return n;
};
const maxQueries=option('max-search',240);
const maxDirect=option('max-direct',240);
const root=process.cwd(),dir=path.join(root,'research','catalog');
const source=readCatalog(),catalog=prepareResearchCatalog(source);
const seedPath=path.join(dir,'bird-researched-prices-v2-2026-11-14.json');
const seeds=JSON.parse(fs.readFileSync(seedPath,'utf8')).prices;
const seedById=new Map(seeds.map(x=>[x.id,x]));
const allowed=new Set(['www.startech.com.bd','startech.com.bd','www.ryans.com','ryans.com','waltonbd.com','www.waltonbd.com','www.pickaboo.com','pickaboo.com','transcomdigital.com','www.transcomdigital.com','www.techlandbd.com','techlandbd.com','computervision.com.bd']);
const userAgent='BirdElectronicsPriceResearchBot/2.0';
const policies=new Map(),nextAt=new Map(),blocked=new Set();
const now=new Date().toISOString().replace(/[:.]/g,'-');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const csvQ=x=>'"'+String(x??'').replaceAll('"','""')+'"';
const csv=(p,arr,fields)=>fs.writeFileSync(p,[fields.join(','),...arr.map(x=>fields.map(f=>csvQ(x[f])).join(','))].join('\r\n')+'\r\n');
function verifyTarget(){
 const u=new URL(process.env.DATABASE_URL||'');
 if(u.hostname!=='127.0.0.1'||u.port!=='5433'||u.pathname!=='/bird_electronics'||u.username!=='bird_app')throw new Error('Unsafe DB target: expected bird_app on local port 5433 only');
}
function robotsParse(txt){
 const groups=[];let agents=[],rules=[],delay=1.4,hasRules=false;
 const flush=()=>{if(agents.length)groups.push({agents,rules});agents=[];rules=[];hasRules=false;};
 for(const raw of txt.split(/\r?\n/)){
  const line=raw.replace(/\s+#.*$/,'').trim(),i=line.indexOf(':');if(i<0||line.startsWith('#'))continue;
  const field=line.slice(0,i).toLowerCase(),value=line.slice(i+1).trim();
  if(field==='user-agent'){if(hasRules)flush();agents.push(value.toLowerCase());}
  else if(['allow','disallow'].includes(field)&&agents.length){rules.push({field,value});hasRules=true;}
  else if(field==='crawl-delay'&&agents.length){const v=Number(value);if(v>0&&v<120)delay=Math.max(delay,v);hasRules=true;}
 }
 flush();return {groups,delay};
}
function ruleMatches(url,rule){
 if(!rule.value)return false;
 const pat='^'+rule.value.split('*').map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('.*').replace(/\\\$$/,'$');
 try{return new RegExp(pat).test(url.pathname+url.search);}catch{return false;}
}
async function canFetch(u){
 if(blocked.has(u.host))return {ok:false,reason:'source blocked automated requests'};
 if(!policies.has(u.host)){
  try{
   const rsp=await fetch(u.origin+'/robots.txt',{redirect:'manual',signal:AbortSignal.timeout(9000),headers:{'User-Agent':userAgent}});
   if([404,410].includes(rsp.status))policies.set(u.host,{groups:[],delay:1.4});
   else if(rsp.ok)policies.set(u.host,robotsParse(await rsp.text()));
   else policies.set(u.host,null);
  }catch{policies.set(u.host,null);}
 }
 const policy=policies.get(u.host);if(!policy)return {ok:false,reason:'robots.txt unavailable'};
 let groups=policy.groups.filter(g=>g.agents.includes(userAgent.toLowerCase().split('/')[0]));
 if(!groups.length)groups=policy.groups.filter(g=>g.agents.includes('*'));
 const relevant=groups.flatMap(g=>g.rules).filter(r=>ruleMatches(u,r));
 relevant.sort((a,b)=>b.value.length-a.value.length || (a.field==='allow'?-1:1));
 if(relevant[0]?.field==='disallow')return {ok:false,reason:'robots.txt disallows page'};
 return {ok:true,delay:Math.max(1400,Math.ceil(policy.delay*1000))};
}
async function getPage(input){
 let u;try{u=new URL(input);}catch{return {reason:'invalid URL'};}
 if(u.protocol!=='https:'||!allowed.has(u.hostname.toLowerCase()))return {reason:'host not approved'};
 const policy=await canFetch(u);if(!policy.ok)return {reason:policy.reason};
 await pause(Math.max(0,(nextAt.get(u.host)||0)-Date.now()));
 nextAt.set(u.host,Date.now()+policy.delay);
 try{
  const rsp=await fetch(u,{redirect:'manual',headers:{'User-Agent':userAgent,Accept:'text/html'},signal:AbortSignal.timeout(16000)});
  if([403,429].includes(rsp.status))blocked.add(u.host);
  if(!rsp.ok)return {reason:'HTTP '+rsp.status};
  if(!String(rsp.headers.get('content-type')||'').includes('text/html'))return {reason:'not HTML'};
  const length=Number(rsp.headers.get('content-length')||0);
  if(length>3000000)return {reason:'large HTML'};
  const html=await rsp.text();if(html.length>3000000)return {reason:'large HTML'};
  return {html,url:u.href};
 }catch(e){return {reason:'fetch failed '+(e?.name||'unknown')};}
}
function decodeEntities(s){return s.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");}
let searchCount=0,directCount=0;
async function searchWebUrls(item){
 if(searchCount>=maxQueries)return [];
 const q='site:startech.com.bd "'+item.brand+'" "'+item.model+'" price Bangladesh';
 // Public Bing RSS is only used to discover result URLs; *never* use a snippet as price evidence.
 const u=new URL('https://www.bing.com/search');u.searchParams.set('q',q);u.searchParams.set('format','rss');
 const urls=[];searchCount++;
 try{
  const rsp=await fetch(u,{headers:{'User-Agent':userAgent,'Accept':'application/rss+xml,application/xml'},signal:AbortSignal.timeout(12000)});
  if(!rsp.ok)return [];
  const xml=(await rsp.text()).slice(0,300000);
  for(const match of xml.matchAll(/<item>[\s\S]*?<link>([\s\S]*?)<\/link>[\s\S]*?<\/item>/gi)){
   let link;try{link=new URL(decodeEntities(match[1].trim()));}catch{continue;}
   if(link.protocol==='https:'&&allowed.has(link.hostname.toLowerCase())&&!urls.includes(link.href))urls.push(link.href);
   if(urls.length>=4)break;
  }
 }catch{}
 return urls;
}
async function attempt(link,row){
 if(directCount>=maxDirect)return {reason:'direct-request limit reached'};
 directCount++;
 const page=await getPage(link);
 if(!page.html)return page;
 const extracted=extractV2(page.html,row);
 return extracted.price?{...extracted,source_url:page.url,method:'Online exact-model: '+extracted.method,checked_on:new Date().toISOString().slice(0,10)}:extracted;
}
verifyTarget();
fs.mkdirSync(dir,{recursive:true});
const db=await getDb();
try{
 const [identity]=await db`SELECT current_database() AS database_name,current_user AS database_user`;
 if(identity.database_name!=='bird_electronics'||identity.database_user!=='bird_app')throw new Error('Connected DB identity mismatch');
 const records=await db`SELECT id,brand,model,title,price_bdt,active,stock_available,supplier_verified,warranty_verified,image_rights_verified FROM v15_products ORDER BY id`;
 const byId=new Map(catalog.items.map(x=>[x.id,x]));
 if(records.length!==catalog.items.length)throw new Error('DB/catalog count mismatch; no updates attempted');
 const missing=records.filter(r=>Number(r.price_bdt)===0&&!r.active).map(r=>{
  const item=byId.get(String(r.id).trim());
  if(!item||item.brand.toLowerCase()!==String(r.brand).toLowerCase()||item.model.toLowerCase()!==String(r.model).toLowerCase())throw new Error('Catalog mismatch '+r.id);
  return {item,row:source[item.sourceIndex]};
 });
 const backup=path.join(dir,'v15-prices-before-search-v2-'+now+'.json');
 fs.writeFileSync(backup,JSON.stringify(records,null,2)+'\n');
 const proposed=[],unresolved=[];
 console.log('=== BIRD ONLINE PRICE SEARCH v2 ===');
 console.log('Database: VERIFIED / 127.0.0.1:5433');
 console.log('Products still unpriced:',missing.length);
 console.log('Web-researched seed matches:',seeds.length);
 console.log('Mode:',apply?'APPLY DRAFT PRICES':'PREVIEW ONLY');
 for(const [idx,{item,row}] of missing.entries()){
  const found=seedById.get(item.id);
  let result=null;
  if(found&&found.brand.toLowerCase()===item.brand.toLowerCase()&&found.model.toLowerCase()===item.model.toLowerCase()&&goodPrice(found.price_bdt)){
   result={price:found.price_bdt,source_url:found.source_url,method:'Web-researched exact-model evidence (included in ZIP)',checked_on:found.checked_on,availability:'Reference only; Bird stock and approval not confirmed'};
  }
  if(!result && item.model.toLowerCase()==='not stated')result={reason:'Category listing has no identifiable model; not a sellable SKU'};
  if(!result && !offline){
   // First try the exact catalog page with additional structured/headline extraction.
   result=await attempt(row.sourceUrl,{...row,brand:item.brand,model:item.model});
   if(!result.price){
    const urls=await searchWebUrls(item);
    for(const url of urls){
     if(url===row.sourceUrl||directCount>=maxDirect)continue;
     const other=await attempt(url,{...row,brand:item.brand,model:item.model});
     if(other.price){result=other;break;}
    }
   }
  }
  if(!result)result={reason:offline?'offline, no included match':'no reliable exact-model price'};
  if(result.price){
   proposed.push({id:item.id,brand:item.brand,model:item.model,title:item.title,price_bdt:result.price,source_url:result.source_url,checked_on:result.checked_on||new Date().toISOString().slice(0,10),method:result.method,availability:result.availability||'Availability not verified'});
  }else{
   unresolved.push({id:item.id,brand:item.brand,model:item.model,title:item.title,source_url:row.sourceUrl||'',reason:result.reason||'unverified price'});
  }
  if((idx+1)%20===0||idx===missing.length-1)console.log(`Checked ${idx+1}/${missing.length} | sourced ${proposed.length} | unresolved ${unresolved.length} | direct pages ${directCount} | web searches ${searchCount}`);
 }
 const report=path.join(dir,'v15-online-search-v2-'+now+'.json');
 fs.writeFileSync(report,JSON.stringify({generated_at:new Date().toISOString(),apply,proposed,unresolved,backup},null,2)+'\n');
 const missingCsv=path.join(dir,'v15-online-search-v2-'+now+'-missing.csv');
 const pricedCsv=path.join(dir,'v15-online-search-v2-'+now+'-sourced.csv');
 csv(missingCsv,unresolved,['id','brand','model','title','source_url','reason']);
 csv(pricedCsv,proposed,['id','brand','model','title','price_bdt','source_url','checked_on','method','availability']);
 let changed=0;
 if(apply&&proposed.length){
  await db.begin(async tx=>{
   for(const x of proposed){
    const res=await tx`UPDATE v15_products SET price_bdt=${x.price_bdt},updated_at=NOW() WHERE id=${x.id} AND price_bdt=0 AND active=FALSE RETURNING id`;
    changed+=res.length;
   }
   await tx`INSERT INTO v15_audit(actor,action,subject,detail) VALUES('local-operator','online-exact-model-reference-price-v2','v15_products',${JSON.stringify({changed,report,backup,kind:'draft reference prices only'})}::jsonb)`;
  });
 }
 const [totals]=await db`SELECT count(*)::int AS total,count(*) FILTER(WHERE price_bdt>0)::int AS priced,count(*) FILTER(WHERE active)::int AS active,count(*) FILTER(WHERE stock_available>0)::int AS stocked FROM v15_products`;
 console.log('=== PRICE SEARCH v2 RESULTS ===');
 console.log('Candidate exact-model prices:',proposed.length);
 console.log('New draft prices saved:',changed);
 console.log('Total priced:',totals.priced,'/',totals.total);
 console.log('Still missing:',totals.total-totals.priced);
 console.log('Active products:',totals.active);
 console.log('Stocked products:',totals.stocked);
 console.log('Web searches:',searchCount,'; product-page fetches:',directCount);
 console.log('Database backup:',backup);
 console.log('Source evidence report:',report);
 console.log('Sourced CSV:',pricedCsv);
 console.log('Missing CSV:',missingCsv);
 console.log('No products activated; approved selling prices and stock still require merchant review.');
}catch(e){console.error('PRICE SEARCH v2 FAILED:',e.message);process.exitCode=1;}
finally{await closeDb().catch(()=>{});}
