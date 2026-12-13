import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeRequestedItems,planResearchProducts,resolveProducts} from '../src/lib/v24/checkout-selection.mjs';

const haier={slug:'haier-h32s80gfx',id:'official-haier-h32s80gfx',brand:'Haier',model:'H32S80GFX',category:'televisions',title:'Haier H32S80GFX 32-inch QLED'};
const other={slug:'beko-test-123',id:'beko-test',brand:'Beko',model:'TEST-123',category:'televisions',title:'Beko TV'};
const approved={id:'8c3b8c15fc2c9636d12f0c6b9f567b26',title:haier.title,brand:haier.brand,model:haier.model,price_bdt:25800,stock_available:2,active:true,supplier_verified:true,warranty_verified:true,image_rights_verified:true,image_url:null};

test('no selected items -> no products, not full catalog',()=>{
  assert.deepEqual(normalizeRequestedItems([]),[]);
  assert.deepEqual(planResearchProducts([], [haier,other]).lookup, []);
});
test('maps exact selected slug to v15 ID',()=>{
  const plan=planResearchProducts([{slug:haier.slug,quantity:1}], [haier,other]);
  assert.equal(plan.lookup.length,1);
  assert.equal(plan.lookup[0].id,approved.id);
});
test('only requested product returned despite other published products',()=>{
  const plan=planResearchProducts([{slug:haier.slug,quantity:1}], [haier,other]);
  const result=resolveProducts(plan.lookup, plan.unavailable,[approved,{...approved,id:'22222222222222222222222222222222',brand:'Beko',model:'TEST-123'}]);
  assert.equal(result.items.length,1);
  assert.equal(result.items[0].productId,approved.id);
});
test('unpublished / not enough stock unavailable',()=>{
  const plan=planResearchProducts([{slug:haier.slug,quantity:3}], [haier]);
  const result=resolveProducts(plan.lookup, plan.unavailable,[approved]);
  assert.equal(result.items.length,0);
  assert.equal(result.unavailable.length,1);
});
test('no model => no arbitrary match',()=>{
  const plan=planResearchProducts([{slug:'no-model',quantity:1}], [{slug:'no-model',id:'x',brand:'Haier',model:'',category:'televisions',title:'Unknown TV'}]);
  assert.equal(plan.lookup.length,0);
  assert.equal(plan.unavailable.length,1);
});
test('duplicate and tampered quantities rejected',()=>{
  assert.throws(()=>normalizeRequestedItems([{slug:haier.slug,quantity:1},{slug:haier.slug,quantity:2}]),/Duplicate/);
  assert.throws(()=>normalizeRequestedItems([{slug:haier.slug,quantity:999}]),/quantity/);
  assert.throws(()=>normalizeRequestedItems([{slug:'../admin',quantity:1}]),/selected product/);
});
test('legacy cart can resolve only its selected id',()=>{
  const plan=planResearchProducts([{legacyId:haier.id,quantity:1}], [haier,other]);
  assert.equal(plan.lookup.length,1);
  assert.equal(resolveProducts(plan.lookup,[],[approved]).items.length,1);
});
