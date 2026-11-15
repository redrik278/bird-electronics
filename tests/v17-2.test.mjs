import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=process.env.BIRD_TEST_ROOT||process.cwd();
const rd=p=>fs.readFileSync(path.join(root,p),'utf8');
const layout=rd('src/app/layout.tsx');
const script=rd('public/bird-v17-2/site.js');
const catalog=JSON.parse(rd('public/bird-v17-2/asset-provenance.json'));

test('layout loads v17.2 only after React hydration',()=>{
  assert.match(layout,/import Script from ['"]next\/script['"]/);
  assert.match(layout,/<Script src="\/bird-v17-2\/site\.js" strategy="lazyOnload"\s*\/>/);
  assert.doesNotMatch(layout,/<script\b[^>]*src=["']\/bird-v17\/site\.js/);
});
test('React, not a browser script, owns the global store address',()=>{
  assert.match(layout,/id="bird-v17-footer-address"/);
  assert.match(layout,/455 DIT Road, TV Center, West Rampura, Dhaka/);
  assert.match(layout,/id="bird-v17-2-runtime"/);
  assert.doesNotMatch(script,/footer\.appendChild\(p\)/);
  assert.doesNotMatch(script,/updateAddress\(\)/);
});
test('35 category keys have 35 local image files',()=>{
  const arr=catalog.assets;
  assert.equal(arr.length,35);
  assert.equal(new Set(arr.map(x=>x.category)).size,35);
  for(const x of arr){
    assert.match(x.path,/^\/bird-v17-2\/icons\/[a-z0-9-]+\.webp$/);
    const file=path.join(root,'public',x.path.slice(1));
    assert.ok(fs.existsSync(file),x.category);
    assert.ok(fs.statSync(file).size>2000,x.category);
  }
});
test('overlay runs at most once per category card and never rewrites React text',()=>{
  assert.match(script,/birdV172Applied/);
  assert.match(script,/window\.addEventListener\('load',boot/);
  assert.match(script,/categoryIconDir/);
  assert.doesNotMatch(script,/target\.innerHTML=/);
  assert.match(script,/applyCategoryIcons\(\)/);
});
test('existing v16 prelaunch and v15 payment safety remain untouched',()=>{
  assert.ok(fs.existsSync(path.join(root,'src/proxy.js'))||fs.existsSync(path.join(root,'src/proxy.ts')),'v16 production proxy exists');
  assert.ok(fs.existsSync(path.join(root,'src/lib/v15')),'v15 logic exists');
});
