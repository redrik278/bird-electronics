import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {decodeStoredOrderItems} from '../src/lib/v49/stored-order-items.mjs';
import {parseFinalPrices} from '../src/lib/v48/order-management.mjs';
const item={slug:'vision-ac-4-ton-t48k-cassette-inverter-h-c',title:'Vision AC 4 Ton T48K Cassette Inverter H&C',brand:'VISION',quantity:1,online_price_bdt:214400};
test('decodes JSONB array even if adapter returns JSON text',()=>{
 assert.deepEqual(decodeStoredOrderItems(JSON.stringify([item])),[item]);
});
test('decodes double-encoded JSONB data safely',()=>{
 assert.deepEqual(decodeStoredOrderItems(JSON.stringify(JSON.stringify([item]))),[item]);
});
test('keeps already-parsed JSONB arrays and rejects empty or malformed orders',()=>{
 assert.deepEqual(decodeStoredOrderItems([item]),[item]);
 for(const raw of ['[]','{}','not json','null',null,'[{"title":"x","quantity":0}]'])
  assert.throws(()=>decodeStoredOrderItems(raw),/Stored order/);
});
test('uses online-listed unit price and delivery in a full draft total',()=>{
 const items=decodeStoredOrderItems(JSON.stringify([item]));
 assert.equal(items[0].online_price_bdt,214400);
 const quote=parseFinalPrices({unitPricesBdt:[items[0].online_price_bdt],deliveryBdt:500},items);
 assert.equal(quote.subtotalBdt,214400);
 assert.equal(quote.totalBdt,214900);
});
test('admin page decodes stored items instead of silently dropping them',()=>{
 const page=fs.readFileSync(new URL('../src/app/admin/order-requests/page.tsx',import.meta.url),'utf8');
 assert.match(page,/items::text AS items_json/);
 assert.match(page,/decodeStoredOrderItems\(row\.items_json\)/);
 assert.doesNotMatch(page,/items:Array\.isArray\(row\.items\)\?row\.items:\[\]/);
 assert.match(page,/product details unavailable/);
});
test('admin mutation also decodes stored items before validating a saved quote',()=>{
 const db=fs.readFileSync(new URL('../src/lib/v48/order-management-db.mjs',import.meta.url),'utf8');
 assert.match(db,/items::text AS items_json/);
 assert.match(db,/saved\.items=decodeStoredOrderItems\(saved\.items_json\)/);
});
test('admin UI never shows delivery-only total as complete price when product price is missing',()=>{
 const component=fs.readFileSync(new URL('../src/components/admin/order-request-manager.tsx',import.meta.url),'utf8');
 assert.match(component,/Draft total incomplete/);
 assert.match(component,/Add product prices above/);
});
