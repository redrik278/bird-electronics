import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseFinalPrices,validateTransition,validateAdminMutation} from '../src/lib/v48/order-management.mjs';
const items=[{quantity:2},{quantity:1}];
const pending={status:'pending_confirmation',items,unit_prices_bdt:null,total_bdt:null};

test('calculates exact BDT subtotal and delivery total',()=>{
 assert.deepEqual(parseFinalPrices({unitPricesBdt:[11970,14999],deliveryBdt:500},items),{
  unitPricesBdt:[11970,14999],deliveryBdt:500,subtotalBdt:38939,totalBdt:39439
 });
});
test('requires final prices for every product',()=>{
 assert.throws(()=>parseFinalPrices({unitPricesBdt:[100],deliveryBdt:500},items),/every selected product/);
});
test('rejects zero, negative, fractions, giant and string prices',()=>{
 for(const bad of [0,-1,1.2,10_000_001,'5000',null])
 assert.throws(()=>parseFinalPrices({unitPricesBdt:[bad,100],deliveryBdt:500},items),/positive whole BDT/);
});
test('allows free delivery but rejects negative, noninteger and oversized charges',()=>{
 assert.equal(parseFinalPrices({unitPricesBdt:[1,2],deliveryBdt:0},items).totalBdt,4);
 for(const d of [-1,1.7,100001,'0'])
 assert.throws(()=>parseFinalPrices({unitPricesBdt:[1,2],deliveryBdt:d},items),/Delivery charge/);
});
test('rejects unsafe quantities persisted in orders',()=>{
 assert.throws(()=>parseFinalPrices({unitPricesBdt:[100],deliveryBdt:0},[{quantity:999}]),/quantity/);
});
test('does not confirm an unpriced request',()=>{
 assert.throws(()=>validateAdminMutation({action:'set_status',status:'confirmed'},pending),/Save the final prices/);
});
test('confirms priced requests and only valid next statuses',()=>{
 const quoted={...pending,unit_prices_bdt:[100,200],total_bdt:400};
 assert.deepEqual(validateAdminMutation({action:'set_status',status:'confirmed'},quoted),{action:'set_status',status:'confirmed'});
 assert.throws(()=>validateTransition('pending_confirmation','delivered',true),/not allowed/);
 assert.throws(()=>validateTransition('delivered','processing',true),/not allowed/);
 assert.equal(validateTransition('dispatched','delivered',true),'delivered');
});
test('does not modify confirmed price quote or set payment status',()=>{
 assert.throws(()=>validateAdminMutation({action:'save_prices',unitPricesBdt:[100,200],deliveryBdt:0},
  {...pending,status:'confirmed'}),/cannot be changed/);
 assert.throws(()=>validateAdminMutation({action:'set_status',status:'paid'},
  {...pending,status:'confirmed'}),/not allowed/);
});
test('saves complete quotes only when order is pending',()=>{
 const a=validateAdminMutation({action:'save_prices',unitPricesBdt:[100,200],deliveryBdt:50},pending);
 assert.equal(a.quote.totalBdt,450);
});
test('admin endpoint checks session role and origin and uses transaction row lock',()=>{
 const route=fs.readFileSync(new URL('../src/app/api/admin/v48/order-requests/[id]/route.js',import.meta.url),'utf8');
 const db=fs.readFileSync(new URL('../src/lib/v48/order-management-db.mjs',import.meta.url),'utf8');
 assert.match(route,/sameOrigin\(request\)/);
 assert.match(route,/identity\?\.role!=='admin'/);
 assert.match(db,/FOR UPDATE/);
 assert.match(db,/bird_v48_order_request_events/);
});
test('existing payment and customer checkout routes untouched by the admin patch',()=>{
 const route=fs.readFileSync(new URL('../src/lib/v43/production-access.mjs',import.meta.url),'utf8');
 assert.match(route,/path.startsWith\('\/api\/admin\/'\)/);
 assert.match(route,/\/api\/v47\/order-requests/);
});
