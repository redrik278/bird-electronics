import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = p => fs.readFileSync(p,'utf8');

test('brand cards use native anchors, so links work even before hydration',()=>{
  const brand=read('src/components/brand-atelier.tsx');
  assert.match(brand,/return <a \{\.\.\.shared\} href=/);
  assert.match(brand,/<a href=\{'\/shop\?brand='\+encodeURIComponent\(current\.name\)\}/);
  assert.doesNotMatch(brand,/router\.prefetch\(/);
  assert.doesNotMatch(brand,/useRouter\(/);
});

test('product detail links do not fire a separate route prefetch on each mouseover',()=>{
  const card=read('src/components/product-card.tsx');
  assert.match(card,/ProductCard=memo\(ProductCardImpl\)/);
  assert.doesNotMatch(card,/router\.prefetch\(/);
  assert.match(card,/<Link prefetch=\{false\} href=/);
  assert.match(card,/onClick=\{addToCart\}/);
});

test('legacy UI runtime does not scan the whole body or schedule work on every click',()=>{
  const runtime=read('public/bird-v17-2/site.js');
  assert.doesNotMatch(runtime,/new MutationObserver\(scan\)\.observe\(document\.body/);
  assert.doesNotMatch(runtime,/document\.addEventListener\('click',\(\)=>setTimeout\(scan/);
  assert.match(runtime,/observer\.observe\(main,\{childList:true,subtree:true\}\)/);
});

test('styles and checkout server operations are not part of this patch',()=>{
  const manifest=JSON.parse(read('tests/v27-patch-manifest.json'));
  const files=Object.keys(manifest.files);
  assert.equal(files.every(f=>!f.endsWith('.css')&&!f.includes('/api/')&&!f.includes('orders.')),true);
});
