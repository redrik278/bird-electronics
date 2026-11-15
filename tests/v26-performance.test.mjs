import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = file => fs.readFileSync(path.join(process.cwd(),file),'utf8');

test('toast updates do not invalidate the store context for every product card', () => {
  const s=read('src/components/store-provider.tsx');
  assert.match(s,/const notify=useCallback\(/);
  assert.match(s,/\[cart,wishlist,compare,notify\]/);
  assert.doesNotMatch(s,/\[cart,wishlist,compare,notice\]/);
});

test('catalog reuses server-rendered first results and short-lived cached searches', () => {
  const s=read('src/components/catalog-grid.tsx');
  assert.match(s,/Server-rendered first page is already up to date/);
  assert.match(s,/catalogCache\.get\(key\)/);
  assert.match(s,/CATALOG_TTL_MS=30_000/);
  assert.match(s,/typing\?130:0/);
  assert.match(s,/controller\.abort\(\)/);
});

test('product cards are memoized while keeping the cart icon click behavior', () => {
  const s=read('src/components/product-card.tsx');
  assert.match(s,/export const ProductCard=memo\(ProductCardImpl\)/);
  assert.match(s,/onClick=\{addToCart\}/);
  assert.match(s,/writeCart\(window\.localStorage,next\)/);
});

test('brand tiles navigate via native anchors with no hover navigation prefetch', () => {
  const s=read('src/components/brand-atelier.tsx');
  assert.match(s,/return <a \{\.\.\.shared\} href=/);
  assert.match(s,/<a href=\{'\/shop\?brand='\+encodeURIComponent\(current\.name\)\}/);
  assert.doesNotMatch(s,/router\.prefetch\(/);
});

test('product actions never install a whole-page mutation observer or global click scan',()=>{
  const s=read('src/components/bird-v19-product-actions.tsx');
  assert.match(s,/const pathname = usePathname\(\)/);
  assert.match(s,/observer\.observe\(main,/);
  assert.doesNotMatch(s,/observer\.observe\(document\.body,/);
  assert.doesNotMatch(s,/document\.addEventListener\('click'/);
  assert.match(s,/router\.push\('\/v15-checkout\?buy='/);
});

test('cart and checkout internal links use client navigation; payment remains server validated',()=>{
  const a=read('src/app/order-review/page.tsx');
  const b=read('src/app/v15-checkout/page.jsx');
  assert.match(a,/<Link className="bird-v191-secure-link"/);
  assert.match(b,/fetch\('\/api\/v15\/orders'/);
  assert.match(b,/fetch\('\/api\/v24\/checkout-selection'/);
  assert.match(b,/window\.location\.assign\(data\.gatewayUrl\)/);
  assert.match(b,/<Link href="\/shop">Continue shopping<\/Link>/);
});
