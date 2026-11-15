/** Bird v42.1: only browser-servable, byte-validated photos enter the homepage hero. */
import {readFileSync,statSync,openSync,readSync,closeSync} from 'node:fs';
import {join} from 'node:path';

const UPLOAD=/^\/uploads\/bird-products\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(?:jpg|jpeg|png|webp)$/i;
const CACHE=/^\/bird-hero-cache\/[a-f0-9]{64}\.(?:jpg|png|webp)$/;
export const HERO_MANIFEST='public/bird-hero-cache/manifest.json';

export function imageFileType(bytes){
 if(!bytes||bytes.length<12)return null;
 if(bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return 'jpg';
 if(bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10)return 'png';
 if(String.fromCharCode(...bytes.subarray(0,4))==='RIFF'&&String.fromCharCode(...bytes.subarray(8,12))==='WEBP')return 'webp';
 return null;
}
export function safeRemotePhotoUrl(url){
 if(typeof url!=='string'||url.length>1200||/\s/.test(url))return false;
 try{
  const x=new URL(url);
  if(x.protocol!=='https:'||x.username||x.password||x.port||x.hash)return false;
  const host=x.hostname.toLowerCase();
  if(!host.includes('.')||host.endsWith('.local')||host.endsWith('.internal')||host==='localhost')return false;
  if(/^\d+(?:\.\d+){3}$/.test(host)||host.startsWith('['))return false;
  return true;
 }catch{return false;}
}
export function verifiedLocalPhoto(root,src){
 if(typeof src!=='string'||!(UPLOAD.test(src)||CACHE.test(src)))return false;
 try{
  const file=join(root,'public',src.slice(1));
  const st=statSync(file);
  if(!st.isFile()||st.size<16||st.size>6*1024*1024)return false;
  const head=new Uint8Array(16);
  const fd=openSync(file,'r');
  try{readSync(fd,head,0,head.length,0);}finally{closeSync(fd);}
  const format=imageFileType(head);
  if(!format)return false;
  const ext=src.slice(src.lastIndexOf('.')+1).toLowerCase();
  return ext===format||(format==='jpg'&&ext==='jpeg');
 }catch{return false;}
}
export function readHeroCacheManifest(root){
 try{
  const value=JSON.parse(readFileSync(join(root,HERO_MANIFEST),'utf8'));
  if(value.version!==1||!value.images||typeof value.images!=='object'||Array.isArray(value.images))return {};
  return value.images;
 }catch{return {};}
}
export function resolveHeroPhoto(root,url,manifest){
 if(typeof url!=='string')return null;
 if(UPLOAD.test(url))return verifiedLocalPhoto(root,url)?url:null;
 if(!safeRemotePhotoUrl(url))return null;
 const cached=manifest?.[url];
 if(typeof cached!=='string'||!CACHE.test(cached))return null;
 return verifiedLocalPhoto(root,cached)?cached:null;
}
