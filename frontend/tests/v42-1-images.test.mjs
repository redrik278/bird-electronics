import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {imageFileType,resolveHeroPhoto,verifiedLocalPhoto,readHeroCacheManifest,safeRemotePhotoUrl} from '../src/lib/bird-hero-photo.mjs';
const payload=join(fileURLToPath(new URL('.',import.meta.url)),'..');
const read=p=>readFileSync(join(payload,p),'utf8');
const jpeg=Buffer.concat([Buffer.from([255,216,255,224,0,16,74,70,73,70,0,1]),Buffer.alloc(256)]);
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10,0,0,0,13]),Buffer.alloc(256)]);
const webp=Buffer.concat([Buffer.from('RIFFxxxxWEBP'),Buffer.alloc(256)]);
const uuid='83e2fd22-6c28-4c02-a984-e3823f45b96a';
const digest='a'.repeat(64);
function temp(){const root=mkdtempSync(join(tmpdir(),'bird-hero-v42-1-'));return {root,remove:()=>rmSync(root,{recursive:true,force:true})};}
function place(root,rel,data){const file=join(root,'public',rel.slice(1));mkdirSync(join(file,'..'),{recursive:true});writeFileSync(file,data);}
test('real JPEG, PNG, WebP magic bytes recognized; HTML and SVG refused',()=>{
 assert.equal(imageFileType(jpeg),'jpg');assert.equal(imageFileType(png),'png');assert.equal(imageFileType(webp),'webp');assert.equal(imageFileType(Buffer.from('<html><img src=x>')),null);assert.equal(imageFileType(Buffer.from('<svg xmlns="http"/>')),null);
});
test('a catalog URL is not proof that the photo exists locally',()=>{
 const t=temp();try{const url=`/uploads/bird-products/${uuid}.jpg`;assert.equal(resolveHeroPhoto(t.root,url,{}),null);place(t.root,url,jpeg);assert.equal(resolveHeroPhoto(t.root,url,{}),url);}finally{t.remove();}
});
test('a corrupt uploaded image is rejected before server-rendering it',()=>{
 const t=temp();try{const url=`/uploads/bird-products/${uuid}.jpg`;place(t.root,url,Buffer.from('<html>Not Found</html>'));assert.equal(verifiedLocalPhoto(t.root,url),false);}finally{t.remove();}
});
test('path traversal and arbitrary URLs cannot access the file system',()=>{
 const t=temp();try{for(const x of ['/uploads/bird-products/../../.env','/uploads/bird-products/other.jpg','//example.com/evil','http://bad.example/image.png','/bird-hero-cache/../../bad.jpg'])assert.equal(resolveHeroPhoto(t.root,x,{}),null,x);}finally{t.remove();}
});
test('external photos require a verified LOCAL cache entry; direct hotlinks not used',()=>{
 const t=temp(),url='https://cdn.example.com/haier-tv.jpg';
 try{assert.equal(resolveHeroPhoto(t.root,url,{}),null);const file=`/bird-hero-cache/${digest}.jpg`;place(t.root,file,jpeg);assert.equal(resolveHeroPhoto(t.root,url,{[url]:file}),file);assert.equal(resolveHeroPhoto(t.root,url,{[url]:'/uploads/bird-products/'+uuid+'.jpg'}),null);}finally{t.remove();}
});
test('cache manifest is parsed safely and rejects wrong versions',()=>{
 const t=temp(),url='https://cdn.example.com/a.jpg';try{assert.deepEqual(readHeroCacheManifest(t.root),{});place(t.root,'/bird-hero-cache/manifest.json',Buffer.from(JSON.stringify({version:1,images:{[url]:'/bird-hero-cache/'+digest+'.jpg'}})));assert.equal(readHeroCacheManifest(t.root)[url],'/bird-hero-cache/'+digest+'.jpg');place(t.root,'/bird-hero-cache/manifest.json',Buffer.from(JSON.stringify({version:0,images:{[url]:'foo'}})));assert.deepEqual(readHeroCacheManifest(t.root),{});}finally{t.remove();}
});
test('remote photo URL must be HTTPS and public hostname',()=>{
 for(const url of ['http://cdn.example.com/x.jpg','https://localhost/a.jpg','https://127.0.0.1/a.jpg','https://192.168.1.5/a.jpg','https://admin@cdn.example.com/a.jpg','https://cdn.example.com:8443/a.jpg','javascript:alert(1)'])assert.equal(safeRemotePhotoUrl(url),false,url);
 assert.equal(safeRemotePhotoUrl('https://cdn.example.com/a.jpg'),true);
});
test('server hero filters inaccessible photos, favors approved uploads and keeps category slides as fallback',()=>{
 const source=read('src/lib/bird-instant-hero.ts');
 assert.match(source,/resolveHeroPhoto\(root,row\.image_url,cached\)/);
 assert.match(source,/ORDER BY CASE WHEN image_url LIKE '\/uploads\/bird-products\/%' THEN 0 ELSE 1 END/);
 assert.match(source,/const extras=categorySlides\(settings\.categories\)\.slice\(0,Math\.max\(1,5-productSlides\.length\)\)/);
 assert.match(source,/slides:categorySlides\(settings.categories\)/);
 assert.doesNotMatch(source,/safeCatalogPhoto\(/);
});
test('client removes a broken slide rather than leaving a broken img icon indefinitely',()=>{
 const source=read('src/components/bird-instant-hero.tsx');
 assert.match(source,/available=slides.filter\(s=>s.kind==='category'\|\|!broken.includes\(s.id\)\)/);
 assert.match(source,/onError=\{\(\)=>\{setBroken/);
 assert.match(source,/key=\{slide.id\}/);
});
test('only the homepage hero files are changed, no catalog, checkout or financial APIs',()=>{
 const d=read('src/lib/bird-instant-hero.ts');const c=read('src/components/bird-instant-hero.tsx');const script=read('scripts/v42-1/cache-hero-images.mjs');
 assert.doesNotMatch(d+c+script,/UPDATE v15_products|INSERT INTO v15_orders|DELETE FROM v15_products|payment_status\s*=|writeFile.*\.env/);
 assert.match(script,/MAX_BYTES=5\*1024\*1024/);assert.match(script,/AbortSignal\.timeout\(TIMEOUT\)/);
 assert.match(script,/redirect:'error'/);
});
test('product photos use original verified catalog identity, and product labels are not images from unrelated categories',()=>{
 const d=read('src/lib/bird-instant-hero.ts');
 assert.match(d,/image_rights_verified AND warranty_verified AND supplier_verified/);
 assert.match(d,/image:photo,alt:`Product image: \$\{label\}`/);
 assert.match(d,/not an individual product photograph/);
 assert.doesNotMatch(d,/photo\|\|fallbackPhoto/);
});
test('cache generator never writes to product database and limits download size, concurrency, and time',()=>{
 const s=read('scripts/v42-1/cache-hero-images.mjs');assert.match(s,/SELECT id::text AS id, image_url FROM v15_products/);
 assert.doesNotMatch(s,/UPDATE v15_products|INSERT INTO|DELETE FROM|DROP TABLE|ALTER TABLE/);
 assert.match(s,/const MAX_PARALLEL=4/);assert.match(s,/const MAX_ATTEMPTS=12/);assert.match(s,/const TIMEOUT=4000/);
});
