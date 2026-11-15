import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {defaultPresentation,validatePresentation,publicPresentation,allowedFulfillmentTransition} from '../src/lib/admin/v34.mjs';

test('default presentation is valid and complete',()=>{
 assert.deepEqual(validatePresentation(defaultPresentation),defaultPresentation);
});
test('reject injection of unknown settings fields',()=>{
 assert.throws(()=>validatePresentation({...defaultPresentation,checkoutEnabled:true}),/Unknown settings/);
});
test('reject HTML control characters and invalid lengths',()=>{
 assert.throws(()=>validatePresentation({...defaultPresentation,brandTagline:'x'}),/Invalid length/);
 assert.equal(validatePresentation({...defaultPresentation,brandTagline:'QUALITY\nFOR HOMES'}).brandTagline,'QUALITY FOR HOMES');
});
test('public site settings fall back on bad data',()=>{
 assert.deepEqual(publicPresentation({hi:'bad'}),defaultPresentation);
});
test('COD can confirm; orders can progress through delivery',()=>{
 assert.equal(allowedFulfillmentTransition('pending_cod','confirmed','cod'),true);
 assert.equal(allowedFulfillmentTransition('confirmed','shipped','manual_bkash'),true);
 assert.equal(allowedFulfillmentTransition('shipped','delivered','cod'),true);
});
test('no automatic wallet payment confirmation or refunds',()=>{
 assert.equal(allowedFulfillmentTransition('pending_cod','confirmed','manual_bkash'),false);
 assert.equal(allowedFulfillmentTransition('awaiting_payment','confirmed','manual_nagad'),false);
 assert.equal(allowedFulfillmentTransition('confirmed','cancelled','cod'),false);
 assert.equal(allowedFulfillmentTransition('shipped','confirmed','cod'),false);
});
test('new order transitions never update payment flags',()=>{
 const source=fs.readFileSync(new URL('../src/app/api/admin/v34/orders/[id]/route.ts',import.meta.url),'utf8');
 assert.equal(source.includes('payment_status=\'paid\''),false);
 assert.equal(source.includes('stock_available='),false);
 assert.match(source,/allowedFulfillmentTransition/);
});

test('v34.1 orders screen maps database values to full Order contract',()=>{
 const page=fs.readFileSync(new URL('../src/app/admin/orders/page.tsx',import.meta.url),'utf8');
 const model=fs.readFileSync(new URL('../src/components/admin/order-console.tsx',import.meta.url),'utf8');
 assert.match(model,/export type Order=\{/);
 assert.match(page,/const orders:Order\[\]=rows\.map/);
 for(const field of ['id','customer_name','customer_email','customer_phone','region','status','payment_method','payment_status','total_bdt','created_at','claim_status','transaction_ref','item_summary']){
   assert.match(page,new RegExp('\\b'+field+':'));
 }
 assert.match(page,/<OrderConsole initial=\{orders\}/);
});

test('v34.1 photo update always returns a string error',()=>{
 const route=fs.readFileSync(new URL('../src/app/api/admin/v34/media/[id]/route.ts',import.meta.url),'utf8');
 assert.match(route,/typeof result\.error==='string'/);
 assert.match(route,/Product update failed/);
});

test('v34.1 site presentation uses a complete presentation type',()=>{
 const file=fs.readFileSync(new URL('../src/lib/admin/use-site-presentation.ts',import.meta.url),'utf8');
 assert.match(file,/cache=publicPresentation\(v\.presentation\) as Presentation/);
});
