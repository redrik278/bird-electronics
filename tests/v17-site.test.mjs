import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=process.env.BIRD_TEST_ROOT||process.cwd();
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const photos=JSON.parse(read('public/bird-v17/photo-sources.json'));
const contact=JSON.parse(read('public/bird-v17/contact.json'));
const features=JSON.parse(read('public/bird-v17/featured.json'));
const js=read('public/bird-v17/site.js');
test('licensing evidence for every included generic photo and 4K source',()=>{
  assert.ok(photos.photos.length>=20);
  for(const p of photos.photos){assert.match(p.key,/^[a-z0-9-]+$/);assert.ok(p.id>1000);assert.ok(Math.max(p.width,p.height)>=3840);assert.ok(p.photographer);}
  assert.equal(new Set(photos.photos.map(p=>p.id)).size,photos.photos.length);
  assert.match(photos.licenseUrl,/pexels\.com/);
});
test('all 35 visible categories have an intentional photo or pending state',()=>{
  const keys=[...js.matchAll(/\['([a-z0-9-]+)',\[/g)].map(x=>x[1]);assert.equal(new Set(keys).size,35);
  const documented=new Set(photos.photos.map(p=>p.key));
  const pending=new Set(photos.pendingExactPhotoCategories.map(x=>x.toLowerCase()));
  for(const key of keys){assert.ok(documented.has(key)||pending.has(key.replaceAll('-',' '))||pending.has((key==='rice-electric-cookers'?'rice & electric cookers':key==='geysers-water-heaters'?'geysers & water heaters':key==='refrigerators-freezers'?'refrigerators & freezers':key).replaceAll('-',' ')),`Undocumented category ${key}`);}
});
test('business details and WhatsApp recipients use Bangladesh international format',()=>{
  assert.match(contact.streetAddress,/455 DIT Road, TV Center, West Rampura, Dhaka/);
  assert.deepEqual(contact.whatsappNumbers,['01909-361422','01409-844306']);
  assert.match(js,/https:\/\/wa\.me\/880/);
  assert.doesNotMatch(js,/https:\/\/imo\.im\/\$\{number\}/);
});
test('carousel polls verified inventory, rotates five entries and supports accessibility',()=>{
  assert.match(js,/api\/v15\/products/);assert.match(js,/setInterval/);
  assert.equal(features.categoryOrder.length,5);assert.match(js,/prefers-reduced-motion/);assert.match(js,/aria-label/);assert.match(js,/rotationSeconds/);
});
test('layout has stylesheet and deferred runtime marker',()=>{
  const l=read('src/app/layout.tsx');assert.match(l,/import ['"]\.\/bird-v17\.css['"]/);assert.match(l,/bird-v17-2\/site\.js/);assert.match(l,/lazyOnload/);
});
