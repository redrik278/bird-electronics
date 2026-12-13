import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {enabledPaymentOptions,getManualDestination} from '../src/lib/v18/manual.mjs';
const source=readFileSync(new URL('../src/app/page.tsx',import.meta.url),'utf8');
const good={
 V15_ENABLE_ORDERS:'true',V15_ENABLE_COD:'true',V15_SHIPPING_DHAKA_BDT:'60',V15_SHIPPING_OUTSIDE_BDT:'120',
 V15_HASH_SECRET:'x'.repeat(40),DATABASE_URL:'postgresql://test.invalid/db',
 V18_ENABLE_MANUAL_BKASH:'true',V18_BKASH_RECEIVER_APPROVED:'true',V18_BKASH_RECEIVER:'01912345678',
 V18_ENABLE_MANUAL_NAGAD:'true',V18_NAGAD_RECEIVER_APPROVED:'true',V18_NAGAD_RECEIVER:'01412345678'
};
test('homepage no longer wrongly declares catalog out of stock when database URL is absent',()=>{
 assert.doesNotMatch(source,/Please confirm the final price, stock and warranty with Bird Electronics/);
 assert.doesNotMatch(source,/databaseEnabled\(\).*demo-strip/);
});
test('COD, approved bKash and Nagad appear when required settings exist',()=>{
 assert.deepEqual(enabledPaymentOptions(good).map(x=>[x.id,x.enabled]),[
  ['cod',true],['manual_bkash',true],['manual_nagad',true]
 ]);
});
test('manual wallets remain unavailable if receiver is invalid or not approved',()=>{
 assert.equal(enabledPaymentOptions({...good,V18_BKASH_RECEIVER_APPROVED:'false'})[1].enabled,false);
 assert.equal(enabledPaymentOptions({...good,V18_NAGAD_RECEIVER:'019'})[2].enabled,false);
 assert.throws(()=>getManualDestination('manual_bkash',{...good,V18_BKASH_RECEIVER:''}));
});
test('payment methods do not activate without orders, a database URL, or merchant secret',()=>{
 for(const bad of [{V15_ENABLE_ORDERS:'false'},{DATABASE_URL:''},{V15_HASH_SECRET:'no'}]){
  assert.ok(enabledPaymentOptions({...good,...bad}).every(x=>x.enabled===false));
 }
});
