/**
 * Bird Electronics — sourced draft reference-price recovery (2026-11-14)
 * Safety: ONLY local bird_electronics Postgres on port 5433. Updates ONLY
 * inactive, unpriced v15_products. No changes to stock, active, approval flags.
 */
import fs from 'node:fs';
import path from 'node:path';
import {readCatalog} from './_shared.mjs';
import {prepareResearchCatalog} from '../../src/lib/v15/catalog-core.mjs';
import {getDb, closeDb} from '../../src/lib/v15/db.mjs';
import {extractProductPrice,positivePrice} from './bird-online-price-parser.mjs';

const apply = process.argv.includes('--apply');
const offline = process.argv.includes('--offline');
const maxArg=process.argv.find(a=>a.startsWith('--max-online='));
const maxOnline=maxArg?Number(maxArg.split('=')[1]):Number.POSITIVE_INFINITY;
if(maxArg && (!Number.isSafeInteger(maxOnline)||maxOnline<0))throw new Error('Invalid --max-online=N');
const root=process.cwd();
const reportDir=path.join(root,'research','catalog');
const rows=readCatalog();
const catalog=prepareResearchCatalog(rows);
const today=new Date().toISOString().replace(/[:.]/g,'-');
const manifestPath=path.join(reportDir,'bird-online-verified-prices-2026-11-14.json');
if(!fs.existsSync(manifestPath))throw new Error('Missing researched price manifest: '+manifestPath);
const seedList=JSON.parse(fs.readFileSync(manifestPath,'utf8')).prices;

function verifyDatabaseTarget(){
  const u=new URL(process.env.DATABASE_URL||'');
  if(u.hostname!=='127.0.0.1'||u.port!=='5433'||u.pathname!=='/bird_electronics'||u.username!=='bird_app')
    throw new Error('Unsafe database target. Expected dedicated bird_app@127.0.0.1:5433/bird_electronics');
}
function csvEscape(v){return '"'+String(v??'').replaceAll('"','""')+'"';}
function csvFile(filename, records,fields){
 fs.writeFileSync(filename,[fields.join(','),...records.map(x=>fields.map(f=>csvEscape(x[f])).join(','))].join('\r\n')+'\r\n');
}
function low(x){return String(x||'').toLowerCase().trim();}
const allowedHosts=new Set(['www.startech.com.bd','startech.com.bd','waltonbd.com','www.waltonbd.com']);
const byHost=new Map();
const blockedHosts=new Set();
const domainTimes=new Map();
async function pause(ms){if(ms>0)await new Promise(resolve=>setTimeout(resolve,ms));}
function ruleAllows(path,rule){
  const clean=rule.path;
  if(!clean)return false;
  let pattern='^'+clean.split('*').map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('.*');
  if(pattern.endsWith('$'))pattern=pattern.slice(0,-1)+'$';
  try{return new RegExp(pattern).test(path);}catch{return false;}
}
function parseRobots(txt){
  const groups=[];let agents=[],rules=[],inGroup=false,delay=1.5;
  const flush=()=>{if(agents.length)groups.push({agents,rules});agents=[];rules=[];inGroup=false;};
  for(const raw of txt.split(/\r?\n/)){
    const ln=raw.replace(/\s+#.*$/,'').trim();
    if(!ln||ln.startsWith('#'))continue;
    const idx=ln.indexOf(':');if(idx<0)continue;
    const key=ln.slice(0,idx).toLowerCase(),value=ln.slice(idx+1).trim();
    if(key==='user-agent'){
      if(inGroup)flush(); agents.push(value.toLowerCase());
    } else if(['allow','disallow'].includes(key)&&agents.length){rules.push({type:key,path:value});inGroup=true;}
    else if(key==='crawl-delay'&&agents.length){const n=Number(value);if(Number.isFinite(n)&&n>0)delay=Math.max(delay,n);inGroup=true;}
  }
  flush();return {groups,delay};
}
async function mayFetch(u){
  if(!byHost.has(u.host)){
    let policy=null;
    try{
      const res=await fetch(u.origin+'/robots.txt',{headers:{'User-Agent':'BirdElectronicsResearchBot/1.0'},redirect:'manual',signal:AbortSignal.timeout(12000)});
      if([404,410].includes(res.status)) policy={groups:[],delay:1.5};
      else if(res.ok) policy=parseRobots(await res.text());
    }catch{}
    byHost.set(u.host,policy);
  }
  const policy=byHost.get(u.host);
  if(!policy)return {ok:false,reason:'robots.txt not accessible; skipped'};
  const groups=policy.groups.filter(g=>g.agents.includes('birdelectronicsresearchbot'));
  const chosen=groups.length?groups:policy.groups.filter(g=>g.agents.includes('*'));
  const applicable=chosen.flatMap(g=>g.rules).filter(r=>r.path&&ruleAllows(u.pathname+u.search,r));
  applicable.sort((a,b)=>b.path.length-a.path.length||(a.type==='allow'?-1:1));
  if(applicable.length&&applicable[0].type==='disallow')return {ok:false,reason:'disallowed by robots.txt'};
  return {ok:true,delayMs:Math.ceil(policy.delay*1000)};
}
async function retrievePrice(item,record){
  if(low(item.model)==='not stated')return {reason:'generic category listing; no specific model'};
  let u;
  try{u=new URL(record.sourceUrl||'');}catch{return {reason:'invalid source URL'};}
  if(u.protocol!=='https:'||!allowedHosts.has(u.hostname.toLowerCase()))return {reason:'source host is not in allowlist'};
  if(blockedHosts.has(u.host))return {reason:'retailer has blocked automated requests'};
  const robots=await mayFetch(u);if(!robots.ok)return {reason:robots.reason};
  const due=(domainTimes.get(u.host)||0)+robots.delayMs;
  await pause(due-Date.now()); domainTimes.set(u.host,Date.now());
  try{
    const rsp=await fetch(u,{redirect:'manual',headers:{'User-Agent':'BirdElectronicsResearchBot/1.0','Accept':'text/html'},signal:AbortSignal.timeout(18000)});
    if([403,429].includes(rsp.status))blockedHosts.add(u.host);
    if(rsp.status!==200)return {reason:'HTTP '+rsp.status};
    if(!String(rsp.headers.get('content-type')||'').toLowerCase().includes('text/html'))return {reason:'source is not HTML'};
    const raw=await rsp.text();
    if(raw.length>4_000_000)return {reason:'HTML too large'};
    const result=extractProductPrice(raw,record);
    return result.price?{...result,source_url:u.href,observed_on:new Date().toISOString().slice(0,10),source_type:'online exact-model listing'}:result;
  }catch(e){return {reason:'fetch failed ('+(e?.name||'unknown')+')'};}
}

verifyDatabaseTarget();
fs.mkdirSync(reportDir,{recursive:true});
const db=await getDb();
try{
 const [identity]=await db`SELECT current_database() AS database_name,current_user AS database_user`;
 if(identity.database_name!=='bird_electronics'||identity.database_user!=='bird_app')throw new Error('Connected database is not Bird Electronics');
 const existing=await db`SELECT id,brand,model,title,price_bdt,stock_available,active,supplier_verified,warranty_verified,image_rights_verified FROM v15_products ORDER BY id`;
 const catalogMap=new Map(catalog.items.map(x=>[x.id,x]));
 const unpriced=existing.filter(row=>row.price_bdt===0&&!row.active).map(row=>{
   const item=catalogMap.get(String(row.id).trim());
   if(!item||low(item.brand)!==low(row.brand)||low(item.model)!==low(row.model))throw new Error('Catalog/database model mismatch for '+row.id);
   return {item,db:row,source:rows[item.sourceIndex]};
 });
 if(existing.length!==catalog.items.length)throw new Error('Database/catalog product count mismatch; no updates attempted');
 const backup=path.join(reportDir,`v15-prices-backup-before-online-recovery-${today}.json`);
 fs.writeFileSync(backup,JSON.stringify(existing,null,2)+'\n');
 const seeds=new Map(seedList.map(x=>[x.id,x]));
 const proposed=[],unresolved=[];
 console.log('=== BIRD ELECTRONICS — ONLINE PRICE RESEARCH ===');
 console.log('Database identity: VERIFIED; source records:',catalog.items.length);
 console.log('Unpriced products:',unpriced.length);
 console.log('Researched exact-model prices in ZIP:',seedList.length);
 console.log('Mode:',apply?'APPLY DRAFT PRICES':'DRY RUN (NO DATABASE UPDATES)');
 console.log('Network:',offline?'OFFLINE (ZIP evidence only)':'Retailer URLs, respecting robots.txt and request limits');
 let attemptedOnline=0;
 for(const [i,entry] of unpriced.entries()){
   const {item,source}=entry;
   let result;
   const known=seeds.get(item.id);
   if(known && low(known.brand)===low(item.brand) && low(known.model)===low(item.model) && known.source_url===source.sourceUrl && positivePrice(known.price_bdt)){
     result={price:known.price_bdt,source_url:known.source_url,observed_on:known.checked_on,method:'hand-verified retailer listing (ZIP evidence)',availabilityNote:'Reference only; merchant stock/availability not verified'};
   }else if(!offline && attemptedOnline<maxOnline && low(item.model)!=='not stated'){
     attemptedOnline++;result=await retrievePrice(item,source);
   }else{
     result={reason:low(item.model)==='not stated'?'generic category listing; model not identified':offline?'offline mode':'online request limit reached'};
   }
   if(result.price){
     proposed.push({id:item.id,brand:item.brand,model:item.model,title:item.title,price_bdt:result.price,source_url:result.source_url,observed_on:result.observed_on,method:result.method,availability_note:result.availabilityNote});
   }else unresolved.push({id:item.id,brand:item.brand,model:item.model,title:item.title,source_url:source.sourceUrl||'',reason:result.reason||'no unambiguous price'});
   if((i+1)%20===0||i===unpriced.length-1)console.log(`Progress: ${i+1}/${unpriced.length}; sourced=${proposed.length}; missing=${unresolved.length}`);
 }
 const reportBase=`v15-online-price-research-${today}`;
 const evidence=path.join(reportDir,reportBase+'.json');
 fs.writeFileSync(evidence,JSON.stringify({created_at:new Date().toISOString(),applied_requested:apply,proposed,unresolved,backup},null,2)+'\n');
 const missingCsv=path.join(reportDir,reportBase+'-missing.csv');
 csvFile(missingCsv,unresolved,['id','brand','model','title','source_url','reason']);
 const proposedCsv=path.join(reportDir,reportBase+'-sourced.csv');
 csvFile(proposedCsv,proposed,['id','brand','model','title','price_bdt','source_url','observed_on','method','availability_note']);
 let changed=0;
 if(apply && proposed.length){
   await db.begin(async tx=>{
     for(const row of proposed){
       const res=await tx`UPDATE v15_products SET price_bdt=${row.price_bdt},updated_at=NOW() WHERE id=${row.id} AND price_bdt=0 AND active=FALSE RETURNING id`;
       changed+=res.length;
     }
     await tx`INSERT INTO v15_audit(actor,action,subject,detail) VALUES('local-operator','online-draft-reference-prices','v15_products',${JSON.stringify({changed,report:evidence,backup,notConfirmedInventory:true})}::jsonb)`;
   });
 }
 const [totals]=await db`SELECT count(*)::int AS total,count(*) FILTER(WHERE price_bdt>0)::int AS priced,count(*) FILTER(WHERE active)::int AS active,count(*) FILTER(WHERE stock_available>0)::int AS stocked FROM v15_products`;
 console.log('=== RECOVERY RESULTS ===');
 console.log('Sourced draft prices:',proposed.length);
 console.log('New draft prices actually written:',changed);
 console.log('Total priced:',totals.priced,'/',totals.total);
 console.log('Still missing:',totals.total-totals.priced);
 console.log('Active products (unchanged by this script):',totals.active);
 console.log('Stocked products (unchanged by this script):',totals.stocked);
 console.log('Full DB backup:',backup);
 console.log('Source evidence:',evidence);
 console.log('Missing-price CSV:',missingCsv);
 console.log('Sourced-price CSV:',proposedCsv);
 console.log('NOTE: These are reference prices. No product has been activated for live sales.');
}catch(e){console.error('PRICE RECOVERY FAILED:',e.message);process.exitCode=1;}
finally{await closeDb().catch(()=>{});}
