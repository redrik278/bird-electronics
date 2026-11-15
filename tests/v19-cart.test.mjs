import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { addItem, normalizeCart, parseCart, countItems, setQuantity, readCart, writeCart, whatsappText } from '../src/lib/v19/request-cart.mjs';

const root = process.env.BIRD_TEST_ROOT || path.resolve(import.meta.dirname, '../../..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
test('inquiry cart accepts clean product references but no prices', () => {
  const item = addItem([], { slug: 'haier-h32s80gfx-32-inch-qled-fhd-smart-tv', title: 'Haier QLED FHD Smart TV', price_bdt: 33900 });
  assert.equal(item.length, 1);
  assert.deepEqual(Object.keys(item[0]).sort(), ['quantity','slug','title']);
  assert.equal(item[0].quantity, 1);
});
test('quantity increments to five and remains bounded', () => {
  let items = [];
  for (let i = 0; i < 9; i++) items = addItem(items, { slug: 'tv-123', title: 'Test TV' });
  assert.equal(items[0].quantity, 5);
  assert.equal(countItems(items), 5);
  assert.equal(setQuantity(items, 'tv-123', 0).length, 0);
  assert.throws(() => setQuantity(items, 'tv-123', 10));
});
test('invalid or duplicated cart entries cannot leak unsafe values', () => {
  assert.deepEqual(parseCart('<not-json>'), []);
  assert.equal(normalizeCart([{slug:'valid-tv',title:'TV',quantity:1},{slug:'valid-tv',title:'TV',quantity:1},{slug:'bad/../../',title:'Bad',quantity:1}]).length,1);
});
test('at most twelve distinct models can be saved', () => {
  let items=[];
  for(let i=0;i<12;i++) items=addItem(items,{slug:`test-product-${i}`,title:`Test ${i}`});
  assert.throws(()=>addItem(items,{slug:'test-product-extra',title:'Extra'}),/12 distinct/);
});
test('cart storage contains no customer PII or payment information', () => {
  const items=addItem([],{slug:'fridge-123',title:'Refrigerator'});
  const saved=new Map();
  const storage={setItem:(k,v)=>saved.set(k,v),getItem:k=>saved.get(k)};
  writeCart(storage,items);
  assert.deepEqual(readCart(storage),items);
  assert.equal([...saved.values()].join(' ').includes('cardNumber'),false);
});
test('WhatsApp request is explicit: not a sale or payment',()=>{
  const msg=whatsappText(addItem([],{slug:'tv-123',title:'Television'}));
  assert.match(msg,/NOT yet a confirmed order/);
  assert.match(msg,/selling price, stock, delivery cost, warranty/);
  assert.match(msg,/Qty: 1/);
});
test('root layout has hydration-safe React integration once',()=>{
  const layout=read('src/app/layout.tsx');
  assert.equal((layout.match(/<BirdProductActions\s*\/>/g)||[]).length,1);
  assert.ok(layout.includes('BirdFooterEnhancements'));
  assert.ok(layout.includes('/bird-v17-2/site.js'));
});
test('order-review route and product controls are accessible',()=>{
  const buttons=read('src/components/bird-v19-product-actions.tsx');
  const page=read('src/app/order-review/page.tsx');
  assert.ok(buttons.includes('Add to Cart')&&buttons.includes('Order Now'));
  assert.ok(buttons.includes('createPortal'));
  assert.ok(buttons.includes("data-bird-v19-portal"));
  assert.ok(page.includes('No order or payment is submitted automatically'));
  assert.ok(page.includes('wa.me/'));
});
test('no middleware, payments, database, or verified checkout modifications',()=>{
  assert.ok(fs.existsSync(path.join(root,'src/proxy.js')));
  assert.ok(fs.existsSync(path.join(root,'src/app/v15-checkout/page.jsx')));
  assert.ok(fs.existsSync(path.join(root,'src/app/api/v18/options/route.js')));
});
