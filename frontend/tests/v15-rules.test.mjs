import {test} from 'node:test';import assert from 'node:assert/strict';
import {researchKey,slugify,integerTaka,shippingFee,validateCart,computeTotal,validatedGatewayPayment} from '../src/lib/v15/rules.mjs';
const customer={name:'Test Customer',email:'buyer@example.com',phone:'01700000000',address:'123 Road, Dhaka, Bangladesh'};
const pid='f'.repeat(32);
const validCart={method:'cod',region:'dhaka',items:[{productId:pid,quantity:2}],customer};
test('Slugs and source keys are deterministic; missing model not guessed',()=>{
 assert.equal(slugify('Air Conditioners'),'air-conditioners');
 assert.equal(researchKey({brand:'Haier',model:'ABC123',category:'televisions'}),'haier|abc123|televisions');
 assert.equal(researchKey({brand:'Haier',category:'televisions'}),null);
 assert.equal(researchKey({brand:'Singer',model:'XYZ',category:'televisions'}),null);
});
test('BDT amounts and shipping charges must be exact integers',()=>{
 assert.equal(integerTaka(500),500);assert.throws(()=>integerTaka(4.50));assert.throws(()=>shippingFee('other',{dhaka:80,outside:150}));assert.equal(shippingFee('outside',{dhaka:80,outside:150}),150);
});
test('Reject duplicate, unbounded, invalid cart items and customer inputs',()=>{
 assert.equal(validateCart(validCart).items[0].quantity,2);
 assert.throws(()=>validateCart({...validCart,items:[{productId:pid,quantity:6}]}));
 assert.throws(()=>validateCart({...validCart,items:[{productId:pid,quantity:2},{productId:pid,quantity:1}]}));
 assert.throws(()=>validateCart({...validCart,customer:{...customer,phone:'invalid'}}));
});
test('Server totals require merchant approval, valid stock, and image rights',()=>{
 const p={id:pid,price_bdt:29000,active:true,stock_available:3,image_rights_verified:true,warranty_verified:true};
 assert.deepEqual(computeTotal([p],validCart.items,100),{subtotal:58000,shipping:100,total:58100});
 assert.throws(()=>computeTotal([{...p,stock_available:1}],validCart.items,100));
 assert.throws(()=>computeTotal([{...p,image_rights_verified:false}],validCart.items,100));
 assert.throws(()=>computeTotal([{...p,price_bdt:0}],validCart.items,100));
});
test('Payment confirmation requires provider result, order, amount, currency and low risk',()=>{
 const order={id:'bbbbeeee-3333-4444-8888-ffffffffffff',total_bdt:58100,gateway_tran_id:'B'+'a'.repeat(24)};
 const p={status:'VALID',tran_id:order.gateway_tran_id,currency:'BDT',amount:'58100.00',risk_level:0};
 assert.equal(validatedGatewayPayment(order,p).verified,true);
 for(const bad of [{amount:'58099.00'},{currency:'USD'},{tran_id:'1234'},{risk_level:1},{status:'FAILED'}])assert.equal(validatedGatewayPayment(order,{...p,...bad}).verified,false);
});
test('Catalog audit preserves originals, separates blocked brands, and deduplicates only exact keys',async()=>{
 const {prepareResearchCatalog}=await import('../src/lib/v15/catalog-core.mjs');
 const source=[{brand:'Haier',model:'H40',category:'televisions',title:'Haier TV'},
  {brand:'Haier',model:'H40',category:'televisions',title:'Duplicate source'},
  {brand:'Haier',model:'H40',category:'refrigerators'},
  {brand:'Singer',model:'X1',category:'refrigerators'},
  {brand:'Walton',title:'Incomplete',category:'televisions'}];
 const json=JSON.stringify(source);const out=prepareResearchCatalog(source);
 assert.equal(out.items.length,2);assert.equal(out.duplicates.length,1);assert.equal(out.excluded.length,1);assert.equal(out.missingModels.length,1);
 assert.equal(JSON.stringify(source),json);
});

test('Oversized request bodies are rejected while small bodies parse safely',async()=>{
 const {readSmallJson,readSmallText}=await import('../src/lib/v15/security.mjs');
 const req=new Request('http://localhost:3000/test',{method:'POST',body:JSON.stringify({ready:true})});
 assert.deepEqual(await readSmallJson(req,100),{ready:true});
 const big=new Request('http://localhost:3000/test',{method:'POST',body:'x'.repeat(30000)});
 await assert.rejects(readSmallText(big,1000));
});
