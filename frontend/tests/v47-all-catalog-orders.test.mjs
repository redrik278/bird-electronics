import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateOrderRequest,resolveOrderRequestItems} from '../src/lib/v47/order-requests.mjs';
import {shouldForwardStorefront} from '../src/lib/v43/production-access.mjs';
const customer={name:'Test Customer',email:'buyer@example.com',phone:'01711111111',address:'Street 123, Dhaka city'};
const req=items=>({customer,region:'dhaka',method:'cod',website:'',items});
const research=[{slug:'example-tv-32-inch',title:'Example TV',brand:'Brand',category:'televisions',model:'',catalogStatus:'research',referencePrice:5000},
 {slug:'example-kettle-2l',title:'Example kettle',brand:'Brand',category:'electric-kettles',catalogStatus:'research',referencePrice:undefined}];
test('catalog models need no manufacturer model or price to accept order',()=>{
 const items=resolveOrderRequestItems([{slug:'example-tv-32-inch',quantity:1},{slug:'example-kettle-2l',quantity:2}],research);
 assert.equal(items.length,2);
 assert.equal(items[0].online_price_bdt,5000);
 assert.equal(items[1].online_price_bdt,null);
 assert.equal(items[1].quantity,2);
 assert.equal(validateOrderRequest(req(items),items).items.length,2);
});
test('unknown product is not replaced with an arbitrary model',()=>{
 assert.throws(()=>resolveOrderRequestItems([{slug:'wrong-sku',quantity:1}],research),/not found/);
});
test('store product can be ordered with its legacy ID',()=>{
 const items=resolveOrderRequestItems([{legacyId:'7',quantity:1}],research,[{id:'7',slug:'store-product',title:'Store model',brand:'Brand',price:1900}]);
 assert.equal(items[0].slug,'store-product');assert.equal(items[0].online_price_bdt,1900);
});
test('customer data, delivery region, and payment preference remain validated',()=>{
 assert.throws(()=>validateOrderRequest({...req([{slug:'a',quantity:1}]),method:'ssl'},[{slug:'a',quantity:1}]),/Invalid payment preference/);
 assert.throws(()=>validateOrderRequest({...req([{slug:'a',quantity:1}]),customer:{...customer,phone:'1234'}},[{slug:'a',quantity:1}]),/Invalid Bangladesh mobile/);
 assert.throws(()=>validateOrderRequest({...req([{slug:'a',quantity:1}]),website:'bot'},[{slug:'a',quantity:1}]),/Invalid order request/);
});
test('new endpoint is POST-only on production host',()=>{
 const args={pathname:'/api/v47/order-requests',hostname:'bird-electronics-bd-preview.netlify.app',production:true};
 assert.equal(shouldForwardStorefront({...args,method:'POST'}),true);
 assert.equal(shouldForwardStorefront({...args,method:'GET'}),false);
 assert.equal(shouldForwardStorefront({...args,method:'DELETE'}),false);
 assert.equal(shouldForwardStorefront({...args,hostname:'unknown.example',method:'POST'}),false);
});
test('checkout has non-payment order path; admin page enforces admin role',()=>{
 const page=fs.readFileSync('src/app/v15-checkout/page.jsx','utf8');
 assert.match(page,/\/api\/v47\/order-requests/);assert.match(page,/requestMode/);
 assert.match(page,/No payment is due now/);
 const admin=fs.readFileSync('src/app/admin/order-requests/page.tsx','utf8');
 assert.ok(admin.indexOf('await requireAdminPage()')<admin.indexOf('getOrderRequestDb()'));
});
