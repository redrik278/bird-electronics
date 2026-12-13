import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const cwd = process.cwd();
function source(file) { return fs.readFileSync(path.join(cwd, file), 'utf8'); }

// Tests run after installation from the Bird Electronics project root.
test('product cards expose an icon-only Add to Cart button', () => {
  const code = source('src/components/product-card.tsx');
  assert.match(code, /className="add-circle"/);
  assert.match(code, /aria-label=\{'Add '\+product\.title\+' to cart'\}/);
  assert.match(code, /onClick=\{addToCart\}/);
});

test('listing Add to Cart uses v19 selected-items checkout cart, not the older legacy cart', () => {
  const code = source('src/components/product-card.tsx');
  assert.match(code, /addItem\(readCart\(window\.localStorage\)/);
  assert.match(code, /writeCart\(window\.localStorage,next\)/);
  assert.match(code, /dispatchEvent\(new Event\(CART_EVENT\)\)/);
  assert.doesNotMatch(code, /add\(product\.id\)/);
});

test('header cart routes to v19 review and updates on cart events', () => {
  const code = source('src/components/site-header.tsx');
  assert.match(code, /href="\/order-review"/);
  assert.match(code, /countItems\(readCart\(window\.localStorage\)\)/);
  assert.match(code, /addEventListener\(CART_EVENT,refresh\)/);
  assert.doesNotMatch(code, /href="\/cart"/);
});

test('the research stock-to-be-confirmed labels are removed', () => {
  const card = source('src/components/product-card.tsx');
  const detail = source('src/components/product-detail.tsx');
  assert.doesNotMatch(card, /Stock to be confirmed|Availability to confirm/);
  assert.doesNotMatch(detail, /Price and availability to be confirmed/);
});

test('every brand tile and spotlight supports native navigation to filtered shop', () => {
  const code = source('src/components/brand-atelier.tsx');
  assert.match(code, /return <a \{\.\.\.shared\} href=/);
  assert.match(code, /<a href=\{'\/shop\?brand='\+encodeURIComponent\(current\.name\)\}/);
  assert.doesNotMatch(code, /router\.prefetch\(/);
});

test('v19 cart item can be added and checked without touching other saved items', async () => {
  const mod = await import(pathToFileURL(path.join(cwd,'src/lib/v19/request-cart.mjs')).href);
  const data = new Map();
  const storage = {getItem: key => data.get(key) ?? null, setItem:(key,val)=>data.set(key,val)};
  const first = mod.addItem(mod.readCart(storage), {slug:'haier-h32s80gfx',title:'Haier H32S80GFX'});
  mod.writeCart(storage, first);
  assert.deepEqual(mod.readCart(storage), [{slug:'haier-h32s80gfx',title:'Haier H32S80GFX',quantity:1}]);
  assert.equal(mod.countItems(mod.readCart(storage)),1);
});
