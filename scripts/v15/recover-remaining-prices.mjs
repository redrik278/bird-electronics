import fs from 'node:fs';
import path from 'node:path';
import {readCatalog} from './_shared.mjs';
import {prepareResearchCatalog} from '../../src/lib/v15/catalog-core.mjs';
import {getDb,closeDb} from '../../src/lib/v15/db.mjs';

const root = process.cwd();
const outDir = path.join(root,'research','catalog');
const normalize = s => String(s ?? '').trim().toLowerCase().replace(/\s+/g,' ');
const validPrice = n => Number.isSafeInteger(Number(n)) && Number(n)>0 && Number(n)<=10_000_000;
const key = r => [normalize(r.brand),normalize(r.title),normalize(r.sourceUrl)].join('\u0001');

const sameModel = (text, model) => {
  const m=String(model||'').trim();
  if (!m || normalize(m)==='not stated') return false;
  const escaped=m.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  return new RegExp('(^|[^a-z0-9])'+escaped+'(?=$|[^a-z0-9])','i').test(String(text||''));
};

const htmlDecode = t=>String(t||'').replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>');

const meta = (html, name) => {
  for (const hit of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag=hit[0];
    const attrs={};
    for (const a of tag.matchAll(/([a-z:-]+)\s*=\s*(["'])(.*?)\2/gi)) attrs[a[1].toLowerCase()]=htmlDecode(a[3]);
    if ((attrs.property||attrs.name||attrs.itemprop||'').toLowerCase()===name.toLowerCase()) return attrs.content||'';
  }
  return '';
};

const offerPrice = o => {
  if (!o||typeof o!=='object')return null;
  if (Array.isArray(o)) return o.length===1?offerPrice(o[0]):null;
  if (o.priceCurrency && !['BDT','TK'].includes(String(o.priceCurrency).toUpperCase()))return null;
  const p=String(o.price||'').replace(/,/g,'').trim();
  return /^\d+(?:\.00?)?$/.test(p) && validPrice(Number(p)) ? Number(p) : null;
};

function structuredPrices(html,model){
  const found=new Set();
  function walk(obj){
    if(Array.isArray(obj)){obj.forEach(walk);return;}
    if(!obj || typeof obj!=='object')return;
    const types=[].concat(obj['@type']||[]).map(v=>String(v).toLowerCase());
    if(types.some(v=>v==='product'||v.endsWith('/product'))){
      const productText=[obj.name,obj.model,obj.mpn,obj.sku].filter(Boolean).join(' ');
      if(sameModel(productText,model)){
        const p=offerPrice(obj.offers);
        if(p)found.add(p);
      }
    }
    for(const [k,v] of Object.entries(obj)){
      if(k==='offers' || k==='image')continue;
      if(v&&typeof v==='object')walk(v);
    }
  }
  for(const m of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
    try {walk(JSON.parse(m[1].trim()));}catch{}
  }
  return found.size===1?[...found][0]:null;
}

function pagePrice(html,model){
  const title=meta(html,'og:title') || htmlDecode(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g,' ')||'');
  if(!sameModel(title,model))return null;
  const structured=structuredPrices(html,model);
  if(structured)return structured;
  const p=meta(html,'product:price:amount') || meta(html,'og:price:amount');
  const curr=meta(html,'product:price:currency') || meta(html,'og:price:currency') || 'BDT';
  if(!['BDT','TK'].includes(curr.toUpperCase()))return null;
  const n=Number(String(p).replace(/,/g,''));
  return p && validPrice(n) && /^\d+(?:\.00?)?$/.test(String(p).replace(/,/g,''))?n:null;
}

const robots=new Map(),blockedHosts=new Set();

async function allowedByRobots(url){
  const host=url.host;
  if(!robots.has(host)){
    try{
      const rsp=await fetch(url.origin+'/robots.txt',{signal:AbortSignal.timeout(8000),headers:{'User-Agent':'BirdElectronicsResearchBot/1.0'}});
      if(rsp.status===404 || rsp.status===410)robots.set(host,{groups:[{agents:['*'],rules:[]}],delay:1});
      else if(!rsp.ok)robots.set(host,null);
      else{
        const txt=await rsp.text();
        const groups=[];let agents=[],rules=[],inRules=false;let delay=1;
        function save(){if(agents.length)groups.push({agents,rules});agents=[];rules=[];inRules=false;}
        for(const raw of txt.split(/\r?\n/)){
          const line=raw.split('#')[0].trim();if(!line)continue;
          const i=line.indexOf(':');if(i<0)continue;
          const field=line.slice(0,i).toLowerCase(),value=line.slice(i+1).trim();
          if(field==='user-agent'){
            if(inRules)save();agents.push(value.toLowerCase());
          }else if((field==='allow'||field==='disallow')&&agents.length){
            rules.push({allow:field==='allow',path:value});inRules=true;
          }else if(field==='crawl-delay'&&agents.length && Number(value)>0){
            delay=Math.max(delay,Number(value));inRules=true;
          }
        }
        save();robots.set(host,{groups,delay});
      }
    }catch{robots.set(host,null);}
  }
  const policy=robots.get(host);if(!policy)return false;
  const names=['birdelectronicsresearchbot','*'];let rs=[];
  for(const name of names){
    const groups=policy.groups.filter(g=>g.agents.includes(name));
    if(groups.length){rs=groups.flatMap(g=>g.rules);break;}
  }
  let best=null;const target=url.pathname+url.search;
  for(const r of rs){
    if(!r.path)continue;
    const pat='^'+r.path.split('*').map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('.*').replace(/\\\$/,'$');
    try{
      if(new RegExp(pat).test(target) && (!best || r.path.length>best.path.length || (r.path.length===best.path.length && r.allow)))best=r;
    }catch{}
  }
  return !best || best.allow;
}

async function livePrice(row){
  if(normalize(row.model)==='not stated')return {reason:'model not identified'};
  let url;try{url=new URL(row.sourceUrl||'');}catch{return {reason:'invalid source URL'};}
  if(url.protocol!=='https:' || !['www.startech.com.bd','startech.com.bd','waltonbd.com','www.waltonbd.com'].includes(url.hostname)){
    return {reason:'unsupported source'};
  }
  if(blockedHosts.has(url.host))return {reason:'source blocked requests'};
  if(!await allowedByRobots(url))return {reason:'robots disallow/unavailable'};
  await new Promise(r=>setTimeout(r,Math.max(1300,(robots.get(url.host)?.delay||1)*1000)));
  try{
    const rsp=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{'User-Agent':'BirdElectronicsResearchBot/1.0','Accept':'text/html'}});
    if(rsp.status===403||rsp.status===429)blockedHosts.add(url.host);
    if(rsp.status!==200)return {reason:'HTTP '+rsp.status};
    if(!(rsp.headers.get('content-type')||'').includes('text/html'))return {reason:'not HTML'};
    const html=(await rsp.text()).slice(0,4_000_000);
    const price=pagePrice(html,row.model);
    return price?{price,source:'live product page'}:{reason:'no exact-model structured price'};
  }catch(e){return {reason:'fetch unavailable: '+e.name};}
}

const dbUrl=new URL(process.env.DATABASE_URL||'');
if(dbUrl.hostname!=='127.0.0.1'||dbUrl.port!=='5433'||dbUrl.pathname!=='/bird_electronics'||dbUrl.username!=='bird_app'){
  throw new Error('Expected dedicated Bird Electronics database on 127.0.0.1:5433');
}

const source=readCatalog();
const catalog=prepareResearchCatalog(source);
const history=new Map();

for(const name of ['before-ac-model-recovery-20261112_090921.json','before-focused-appliances-20261112_073838.json']){
  const file=path.join(outDir,'backups',name);
  if(!fs.existsSync(file))continue;
  for(const row of JSON.parse(fs.readFileSync(file,'utf8'))){
    if(!validPrice(row.referencePrice))continue;
    const k=key(row);
    if(!history.has(k))history.set(k,new Set());
    history.get(k).add(row.referencePrice);
  }
}

const client=await getDb();
try{
  const existing=await client`SELECT id,title,brand,model,price_bdt,active,stock_available FROM v15_products ORDER BY id`;
  const rows=new Map(existing.map(x=>[x.id.trim(),x]));
  if(rows.size!==catalog.items.length)throw new Error('Catalog/database count mismatch; no prices changed');

  const backup=path.join(outDir,'v15-price-backup-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json');
  fs.writeFileSync(backup,JSON.stringify(existing,null,2));

  const updates=[],remaining=[];
  let checked=0;

  for(const item of catalog.items){
    const dbrow=rows.get(item.id);
    if(!dbrow || dbrow.price_bdt>0 || dbrow.active)continue;
    const row=source[item.sourceIndex];
    let result;
    if(validPrice(row.referencePrice)){
      result={price:row.referencePrice,source:'catalog'};
    }else{
      const h=history.get(key(row));
      if(h?.size===1)result={price:[...h][0],source:'saved research history'};
      else result=await livePrice(row);
    }

    if(result.price)updates.push({id:item.id,title:item.title,price:result.price,source:result.source,sourceUrl:row.sourceUrl});
    else remaining.push({id:item.id,title:item.title,model:item.model,sourceUrl:row.sourceUrl,reason:result.reason||'unverified price'});

    checked++;
    if(checked%25===0)console.log('Checked',checked,'unpriced products; candidate prices',updates.length);
  }

  const now=new Date().toISOString().replace(/[:.]/g,'-');
  const report=path.join(outDir,'v15-price-recovery-'+now+'.json');
  fs.writeFileSync(report,JSON.stringify({generatedAt:new Date().toISOString(),updates,remaining,backup},null,2));

  const csv=path.join(outDir,'v15-prices-still-missing-'+now+'.csv');
  const quote=x=>'"'+String(x??'').replace(/"/g,'""')+'"';
  const fields=['id','title','model','sourceUrl','reason'];
  fs.writeFileSync(csv,[fields.join(','),...remaining.map(r=>fields.map(k=>quote(r[k])).join(','))].join('\n')+'\n');

  let applied=0;
  await client.begin(async tx=>{
    for(const u of updates){
      const changed=await tx`UPDATE v15_products SET price_bdt=${u.price},updated_at=NOW() WHERE id=${u.id} AND price_bdt=0 AND active=FALSE RETURNING id`;
      applied+=changed.length;
    }
    await tx`INSERT INTO v15_audit(actor,action,subject,detail) VALUES('local-operator','verified-source-draft-price-recovery','v15_products',${JSON.stringify({applied,report})}::jsonb)`;
  });

  const [stats]=await client`SELECT count(*)::int AS total,count(*) FILTER(WHERE price_bdt>0)::int AS priced,count(*) FILTER(WHERE active)::int AS active FROM v15_products`;

  console.log('=== PRICE RECOVERY RESULTS ===');
  console.log('New draft prices:',applied);
  console.log('Total priced:',stats.priced,'of',stats.total);
  console.log('Still missing:',stats.total-stats.priced);
  console.log('Active products (unchanged):',stats.active);
  console.log('Backup:',backup);
  console.log('Detailed report:',report);
  console.log('Missing-price CSV:',csv);
}finally{await closeDb();}