/** Bird Electronics v13.5: conservative, self-contained local brand logo completion.
 *  Reads a curated Commons filename manifest, fetches assets to public/brand-logos,
 *  validates SVG/PNG data before saving, and updates only the existing logo map.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const projectPath=process.argv[2];
const offline=process.argv.includes('--offline');
const root=path.resolve(projectPath||'.');
const manifestFile=path.join(path.dirname(fileURLToPath(import.meta.url)),'brand-sources-v13_5.json');
const data=JSON.parse(fs.readFileSync(manifestFile,'utf8'));
const logoDir=path.join(root,'public','brand-logos');
const mapFile=path.join(root,'src','components','brand-logo-assets.ts');
const reportFile=path.join(root,'research','catalog','brand-logo-assets-v13_5.json');


const knownMissing = ["walton", "tcl", "beko", "daikin", "delonghi", "general", "kelvinator", "kenwood", "oraimo", "pigeon", "pureit", "rowa", "sharp", "smart", "tefal", "tesy", "transtec", "whirlpool"];

export function checkSvg(content){
 if(typeof content !== 'string' || content.length<100 || content.length>450000) return false;
 if(!/<svg[\s>]/i.test(content)||!/<\/svg\s*>/i.test(content))return false;
 if(/<!\s*(?:DOCTYPE|ENTITY)\b|<script\b|<foreignObject\b|<iframe\b|<object\b|<embed\b|<image\b|<use\b|<animate\b|<set\b|javascript\s*:|@import\b|\bon[a-z]+\s*=/i.test(content))return false;
 if(/\b(?:href|xlink:href)\s*=\s*["']\s*(?:https?:|\/\/|data:)/i.test(content))return false;
 if(/url\s*\(\s*["']?\s*(?:https?:|\/\/|data:)/i.test(content))return false;
 if(/<\?\s*(?!xml\b)[\s\S]*?\?>/i.test(content))return false;
 return true;
}
export function checkPng(buffer){
 if(!Buffer.isBuffer(buffer)||buffer.length<150||buffer.length>3500000) return false;
 if(buffer.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')return false;
 if(buffer.subarray(12,16).toString('ascii')!=='IHDR')return false;
 const width=buffer.readUInt32BE(16),height=buffer.readUInt32BE(20);
 return width>=120 && height>=30 && width<=15000 && height<=15000;
}
export function assetValid(filename,kind){
 if(!fs.existsSync(filename))return false;
 const blob=fs.readFileSync(filename);
 return kind==='svg'?checkSvg(blob.toString('utf8')):checkPng(blob);
}
export function commonsUrl(filename){
 const normalized=filename.normalize('NFC').replace(/ /g,'_');
 const md5=crypto.createHash('md5').update(normalized).digest('hex');
 return `https://upload.wikimedia.org/wikipedia/commons/${md5[0]}/${md5.slice(0,2)}/${encodeURIComponent(normalized)}`;
}
export function commonsRedirect(filename){
 return `https://commons.wikimedia.org/wiki/Special:Redirect/file/${encodeURIComponent(filename.normalize('NFC').replace(/ /g,'_'))}`;
}
export function parseExistingMap(source){
 const rx=/(export\s+const\s+brandLogoAssets\s*(?::\s*Record\s*<\s*string\s*,\s*string\s*>)?\s*=\s*)(\{[\s\S]*?\})(\s*;?)/m;
 const hit=source.match(rx);
 if(!hit)throw new Error('Unrecognized brand-logo-assets.ts; not overwriting original code.');
 const body=hit[2].slice(1,-1);
 const property=/(["']?)([a-zA-Z0-9_-]+)\1\s*:\s*(["'])(\/brand-logos\/[a-zA-Z0-9._-]+)\3\s*,?/g;
 const residue=body.replace(property,'').replace(/[\s,]/g,'');
 if(residue)throw new Error('Unexpected logo-map structure; no modifications made: '+residue.slice(0,35));
 const mapping={};
 for(const m of body.matchAll(property))mapping[m[2].toLowerCase()]=m[4];
 return {rx,hit,mapping};
}
export function renderExistingMap(source,parsed,mapping){
 const pairs=Object.entries(mapping).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n');
 return source.replace(parsed.hit[0],`${parsed.hit[1]}{\n${pairs}\n}${parsed.hit[3]||';'}`);
}
function actualLocalAsset(brand){
 const svg=path.join(logoDir,`${brand}.svg`),png=path.join(logoDir,`${brand}.png`);
 if(assetValid(svg,'svg'))return `/brand-logos/${brand}.svg`;
 if(assetValid(png,'png'))return `/brand-logos/${brand}.png`;
 return null;
}
function fetchWithTimeout(url, timeout=14500){
 const ctrl=new AbortController();
 const timer=setTimeout(()=>ctrl.abort(),timeout);
 return fetch(url,{signal:ctrl.signal,redirect:'follow',headers:{'Accept':'image/svg+xml,image/png,*/*;q=0.3','User-Agent':'Mozilla/5.0 (compatible; BirdElectronicsBrandAssets/1.0)'}}).finally(()=>clearTimeout(timer));
}
async function attemptFetch(asset){
 const {brand,file,format}=asset;
 const existing=actualLocalAsset(brand);
 if(existing) return {brand,status:'already-local',path:existing,sourceFile:file};
 if(offline)return {brand,status:'offline-skipped',sourceFile:file};
 const target=path.join(logoDir,`${brand}.${format}`);
 let error='No accessible verified image';
 for(const url of [commonsUrl(file),commonsRedirect(file)]){
  try {
   const response=await fetchWithTimeout(url);
   if(!response.ok){error=`HTTP ${response.status}`;continue;}
   const host=new URL(response.url).hostname;
   if(!['upload.wikimedia.org','commons.wikimedia.org'].includes(host)){error='Redirect outside Wikimedia';continue;}
   const size=Number(response.headers.get('content-length')||0);
   if(size>3500000){error='Oversized file';continue;}
   const bytes=Buffer.from(await response.arrayBuffer());
   const valid=format==='svg'?checkSvg(bytes.toString('utf8')):checkPng(bytes);
   if(!valid){error='Failed local SVG/PNG security and integrity validation';continue;}
   const temp=target+`.tmp-${process.pid}`;
   fs.writeFileSync(temp,bytes,{flag:'wx'});
   fs.renameSync(temp,target);
   return {brand,status:'downloaded',path:`/brand-logos/${brand}.${format}`,bytes:bytes.length,sourceFile:file,sourcePage:`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g,'_'))}`};
  }catch(ex){error=String(ex?.cause?.code||ex?.name||ex?.message||ex).slice(0,130)}
 }
 return {brand,status:'unavailable',sourceFile:file,error};
}

export async function run(){
 if(!projectPath)throw new Error('Project path required.');
 if(!fs.existsSync(mapFile))throw new Error('Brand logo map not found; install v13.4 first.');
 fs.mkdirSync(logoDir,{recursive:true});
 fs.mkdirSync(path.dirname(reportFile),{recursive:true});
 const parsed=parseExistingMap(fs.readFileSync(mapFile,'utf8'));
 const results=[];
 // Small bounded batches, reducing network pressure and rate-limit risk.
 for(let i=0;i<data.assets.length;i+=3){
  const entries=await Promise.all(data.assets.slice(i,i+3).map(attemptFetch));
  results.push(...entries);
  for(const item of entries)console.log(`BRAND ${item.brand}: ${item.status}${item.error?' ('+item.error+')':''}`);
 }
 const next={...parsed.mapping};
 for(const candidate of data.assets){
  const asset=actualLocalAsset(candidate.brand);
  if(asset){next[candidate.brand]=asset;}
 }
 const mapOutput=renderExistingMap(fs.readFileSync(mapFile,'utf8'),parsed,next);
 // Changes only if an authentic, locally validated asset exists.
 if(mapOutput!==fs.readFileSync(mapFile,'utf8')){
  const tmp=mapFile+`.new-${process.pid}`;
  fs.writeFileSync(tmp,mapOutput,'utf8');
  fs.renameSync(tmp,mapFile);
 }
 const without=knownMissing.filter(b=>!actualLocalAsset(b));
 const report={version:'13.5',generatedAt:new Date().toISOString(),before:knownMissing.length,attempted:data.assets.length,downloaded:results.filter(r=>r.status==='downloaded').length,alreadyLocal:results.filter(r=>r.status==='already-local').length,nowWithArt:knownMissing.length-without.length,stillWithoutArt:without,results,sourceManifest:'scripts/brand-sources-v13_5.json',note:'Checked brand names only. No invented logo files. Artworks are for identification; authorized partnership or trademark permission is not implied.'};
 const tmp=reportFile+`.new-${process.pid}`;
 fs.writeFileSync(tmp,JSON.stringify(report,null,2)+'\n','utf8');
 fs.renameSync(tmp,reportFile);
 console.log('BRAND_COMPLETION '+JSON.stringify({attempted:report.attempted,newlyDownloaded:report.downloaded,remaining:report.stillWithoutArt,report:reportFile}));
}
// Do not perform network actions merely because this module is imported by tests.
const cli=process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(cli)run().catch(e=>{console.error('BRAND_COMPLETION_FAILED',e.stack||e);process.exitCode=1;});
