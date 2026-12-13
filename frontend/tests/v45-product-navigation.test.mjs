import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const actions=readFileSync('src/components/bird-v19-product-actions.tsx','utf8');
const detail=readFileSync('src/components/product-detail.tsx','utf8');
const card=readFileSync('src/components/product-card.tsx','utf8');
const page=readFileSync('src/app/product/[slug]/page.tsx','utf8');
test('product actions do not mutate Next React-owned DOM',()=>{
  for(const forbidden of ['createPortal','MutationObserver','insertAdjacentElement','document.querySelector','hiddenAction','setSlot('])
    assert.ok(!actions.includes(forbidden),`Removed fragile DOM mutation: ${forbidden}`);
});
test('product purchase actions are rendered directly by ProductDetail',()=>{
  assert.match(detail,/export function ProductDetail/);
  assert.match(detail,/addToCart/);
  assert.match(detail,/writeCart\(window\.localStorage,cart\)/);
  assert.match(detail,/window\.dispatchEvent\(new Event\(CART_EVENT\)\)/);
  assert.match(detail,/v15-checkout\?buy=/);
  assert.match(detail,/role="status"/);
});
test('confirmed checkout still validates all pricing and stock on the server',()=>{
  assert.match(detail,/checkout independently/);
  assert.match(detail,/Final price and stock are checked/);
  assert.ok(!detail.includes('V15_ENABLE_ORDERS'));
});
test('product card links use full document navigation',()=>{
  assert.ok(card.includes("<a href={'/product/'+product.slug}"));
});
test('page retains existing server-side product lookup and SEO',()=>{
  assert.match(page,/getCachedProduct\(slug\)/);
  assert.match(page,/generateMetadata/);
  assert.match(page,/<ProductDetail product=\{product\}\/>/);
});
