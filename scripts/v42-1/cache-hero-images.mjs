/**
 * Offline preparation of local hero thumbnails, never a public network proxy.
 * Reads approved URLs in the local verified catalog; writes ONLY static public cache assets.
 * No prices, inventory, purchases, credentials, accounts or image_url columns are touched.
 * Requires NODE >=20 (Bird runs >=24); use: node --env-file-if-exists=.env.local scripts/v42-1/cache-hero-images.mjs
 */
import {createHash} from 'node:crypto';
import {lookup} from 'node:dns/promises';
import {mkdir,rename,writeFile} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {imageFileType,readHeroCacheManifest,resolveHeroPhoto,safeRemotePhotoUrl} from '../../src/lib/bird-hero-photo.mjs';

const root=process.cwd();
const cacheDir=join(root,'public','bird-hero-cache');
const manifestFile=join(cacheDir,'manifest.json');
const MAX_BYTES=5*1024*1024;
const MAX_ATTEMPTS=12;
const MAX_PARALLEL=4;
const TIMEOUT=4000;
const protectedHostname=(address)=>{
 const a=String(address||'').toLowerCase();
 if(a.includes(':'))return a==='::1'||a.startsWith('fe80:')||a.startsWith('fc')||a.startsWith('fd')||a==='::'||a.startsWith('::ffff:');
 const n=a.split('.').map(Number);
 if(n.length!==4||n.some(v=>!Number.isInteger(v)||v<0||v>255))return true;
 return n[0]===0||n[0]===10||n[0]===127||n[0]===169&&n[1]===254||n[0]===172&&n[1]>=16&&n[1]<=31||n[0]===192&&n[1]===168||n[0]>=224||n[0]===100&&n[1]>=64&&n[1]<=127||n[0]===192&&n[1]===0&&n[2]===0;
};
async function downloadApprovedPhoto(url){
 if(!safeRemotePhotoUrl(url))throw Error('Not a safe public HTTPS image address');
 const u=new URL(url);
 const addresses=await lookup(u.hostname,{all:true});
 if(!addresses.length||addresses.some(a=>protectedHostname(a.address)))throw Error('Image address resolves to a non-public network');
 const response=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(TIMEOUT),headers:{Accept:'image/webp,image/jpeg,image/png'}});
 if(!response.ok)throw Error('HTTP '+response.status);
 const mime=response.headers.get('content-type')||'';
 if(!/^(image\/(?:jpeg|png|webp)|application\/octet-stream)/i.test(mime))throw Error('Response is not a supported image');
 const length=Number(response.headers.get('content-length')||0);
 if(length>MAX_BYTES)throw Error('Image exceeds safe 5MB limit');
 if(!response.body)throw Error('Empty image response');
 let total=0;const chunks=[];const reader=response.body.getReader();
 try{while(true){const {value,done}=await reader.read();if(done)break;if(!value)continue;total+=value.length;if(total>MAX_BYTES)throw Error('Image exceeded safe 5MB limit');chunks.push(value);}}
 finally{try{await reader.cancel();}catch{}}
 const bytes=Buffer.concat(chunks,total);
 if(bytes.length<128)throw Error('Image too small to be valid');
 const kind=imageFileType(bytes);
 if(!kind)throw Error('Image format signature is not JPEG, PNG or WebP');
 return {bytes,kind};
}
function idsFromConfig(){
 try{const raw=JSON.parse(readFileSync(join(root,'public','bird-v17','featured.json'),'utf8'));return Array.isArray(raw.productIds)?raw.productIds.filter(x=>typeof x==='string').slice(0,20):[];}catch{return [];}
}

let pool;
try{
 if(!process.env.DATABASE_URL)throw Error('DATABASE_URL is not configured. Product image cache was not changed.');
 const {default:postgres}=await import('postgres');
 pool=postgres(process.env.DATABASE_URL,{max:1,connect_timeout:5,idle_timeout:5});
 const rows=await pool`SELECT id::text AS id, image_url FROM v15_products
   WHERE active=TRUE AND stock_available>0 AND price_bdt>0
     AND image_rights_verified AND warranty_verified AND supplier_verified
     AND image_url IS NOT NULL AND BTRIM(image_url)<>''
   ORDER BY CASE WHEN image_url LIKE '/uploads/bird-products/%' THEN 0 ELSE 1 END, brand,title LIMIT 150`;
 const preferred=idsFromConfig();
 const ordered=[...rows].sort((a,b)=>{
  const ia=preferred.indexOf(String(a.id)),ib=preferred.indexOf(String(b.id));
  return (ia<0?100:ia)-(ib<0?100:ib);
 });
 await mkdir(cacheDir,{recursive:true});
 const old=readHeroCacheManifest(root);
 const next={...old};
 let goodLocal=0,usedCache=0,saved=0,failed=0;
 const candidates=[];
 for(const row of ordered){
  const url=String(row.image_url||'');
  const existing=resolveHeroPhoto(root,url,old);
  if(existing){if(existing.startsWith('/uploads/'))goodLocal++;else usedCache++;continue;}
  if(safeRemotePhotoUrl(url)&&candidates.length<MAX_ATTEMPTS)candidates.push({id:String(row.id),url});
 }
 for(let i=0;i<candidates.length && goodLocal+usedCache+saved<4;i+=MAX_PARALLEL){
  await Promise.all(candidates.slice(i,i+MAX_PARALLEL).map(async({id,url})=>{
   try{
    const {bytes,kind}=await downloadApprovedPhoto(url);
    const filename=createHash('sha256').update(url).digest('hex')+'.'+kind;
    const path=join(cacheDir,filename),tmp=path+'.tmp-'+process.pid;
    await writeFile(tmp,bytes,{flag:'w'});
    await rename(tmp,path);
    next[url]='/bird-hero-cache/'+filename;
    saved++;
    console.log('CACHED image for verified product '+id.slice(0,8));
   }catch(error){failed++;console.log('SKIPPED inaccessible image for product '+id.slice(0,8)+': '+(error instanceof Error?error.message:'unavailable'));}
  }));
 }
 const manifest={version:1,updatedAt:new Date().toISOString(),images:next};
 const tmpManifest=manifestFile+'.tmp-'+process.pid;
 await writeFile(tmpManifest,JSON.stringify(manifest,null,2)+'\n','utf8');
 await rename(tmpManifest,manifestFile);
 console.log(`HERO IMAGE REPORT: ${goodLocal} verified local uploads, ${usedCache} existing cached, ${saved} newly downloaded, ${failed} unavailable external images.`);
 console.log('Unavailable images are excluded from named-product slides. Category illustrations will display instead.');
 console.log('No product catalog or payment records were changed.');
}catch(error){
 console.error('HERO IMAGE PREPARATION UNAVAILABLE:',error instanceof Error?error.message:'Unexpected error');
 process.exitCode=1;
}finally{if(pool)await pool.end({timeout:3});}
