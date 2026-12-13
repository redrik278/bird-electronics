import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {getManualDestination,enabledPaymentOptions,normalizeTransactionReference,validateSenderLast4,checkClaimEligibility} from '../src/lib/v18/manual.mjs';
import {validateCart,CHECKOUT_METHODS} from '../src/lib/v15/rules.mjs';
const env={V15_ENABLE_ORDERS:'true',V15_ENABLE_COD:'true',V15_SHIPPING_DHAKA_BDT:'60',V15_SHIPPING_OUTSIDE_BDT:'120',V15_HASH_SECRET:'x'.repeat(40),DATABASE_URL:'postgresql://example.invalid/db',V18_ENABLE_MANUAL_BKASH:'true',V18_BKASH_RECEIVER_APPROVED:'true',V18_BKASH_RECEIVER:'01912345678',V18_ENABLE_MANUAL_NAGAD:'true',V18_NAGAD_RECEIVER_APPROVED:'true',V18_NAGAD_RECEIVER:'01412345678'};
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
test('COD enabled only with business settings and approved inventory gateway',()=>{
 assert.equal(enabledPaymentOptions(env)[0].enabled,true);
 assert.equal(enabledPaymentOptions({...env,V15_ENABLE_ORDERS:'false'})[0].enabled,false);
 assert.equal(enabledPaymentOptions({...env,V15_HASH_SECRET:''})[0].enabled,false);
});
test('Manual payment destinations require operator explicit approval and a Bangladesh account number',()=>{
 assert.equal(getManualDestination('manual_bkash',env).receiver,'01912345678');
 assert.throws(()=>getManualDestination('manual_bkash',{...env,V18_BKASH_RECEIVER_APPROVED:'false'}));
 assert.throws(()=>getManualDestination('manual_nagad',{...env,V18_NAGAD_RECEIVER:'123'}));
 assert.equal(enabledPaymentOptions({...env,V18_NAGAD_RECEIVER_APPROVED:'false'})[2].enabled,false);
});
test('Payment reference validation rejects unsafe or empty values',()=>{
 assert.equal(normalizeTransactionReference(' abC1234 '),'ABC1234');
 for(const value of ['hi','ABC-123','<script>','abc 123','']) assert.throws(()=>normalizeTransactionReference(value));
 assert.equal(validateSenderLast4('1234'),'1234');
 assert.equal(validateSenderLast4(''),null);
 assert.throws(()=>validateSenderLast4('01-2'));
});
test('Manual claims cannot mark orders paid; only awaiting unpaid nonexpired orders can submit proof',()=>{
 const base={payment_method:'manual_bkash',status:'awaiting_payment',payment_status:'unpaid',expires_at:'2099-01-01T00:00:00Z'};
 assert.equal(checkClaimEligibility(base,new Date('2026-11-14T00:00:00Z')),true);
 assert.throws(()=>checkClaimEligibility({...base,status:'confirmed'}));
 assert.throws(()=>checkClaimEligibility({...base,payment_status:'paid'}));
 assert.throws(()=>checkClaimEligibility({...base,expires_at:'2000-01-01T00:00:00Z'}));
});
test('Existing verified cart behavior still accepts COD and only the two intended manual methods',()=>{
 for(const method of ['cod','manual_bkash','manual_nagad','ssl'])assert.equal(CHECKOUT_METHODS.has(method),true);
 assert.equal(CHECKOUT_METHODS.has('personal_send_money'),false);
 const order={method:'manual_bkash',region:'dhaka',items:[{productId:'a'.repeat(32),quantity:1}],customer:{name:'Bird Customer',email:'test@example.test',phone:'01912345678',address:'455 DIT Road, West Rampura, Dhaka'}};
 assert.equal(validateCart(order).method,'manual_bkash');
});
test('Manual transaction cannot be automatically approved from shopper API',()=>{
 const claim=fs.readFileSync(path.join(root,'src/lib/v18/claims.mjs'),'utf8');
 const route=fs.readFileSync(path.join(root,'src/app/api/v18/claim/route.js'),'utf8');
 assert.ok(claim.includes("payment_status='review'"));
 assert.ok(claim.includes("status='manual_review'"));
 assert.ok(!claim.includes("payment_status='paid'"));
 assert.ok(route.includes('requireSameOrigin'));
 assert.ok(route.includes('authorization'));
});
test('Operator action demands independent provider ledger details before marking paid',()=>{
 const cli=fs.readFileSync(path.join(root,'scripts/v18/manage.mjs'),'utf8');
 for(const symbol of ['provider-ledger-checked','ledger-ref','ledger-amount','requireConfirmation',"payment_status='paid'",'v15_audit'])assert.ok(cli.includes(symbol),symbol);
});
test('V16 public prelaunch gate is retained and continues to block commerce in production',async()=>{
 // The v16 proxy and legacy payment routes MUST exist in the installed project.
 // v18 must preserve the gate; their presence is not a failure.
 const proxyPath=path.join(root,'src/proxy.js');
 const gatePath=path.join(root,'src/lib/v16/public-gate.mjs');
 assert.ok(fs.existsSync(proxyPath),'Installed v16 production proxy must remain present');
 assert.ok(fs.existsSync(gatePath),'Installed v16 public gate policy must remain present');
 const proxy=fs.readFileSync(proxyPath,'utf8');
 assert.ok(proxy.includes('classifyV16'),'Production proxy must call the v16 gate');
 assert.ok(proxy.includes("NODE_ENV === 'production'"),'Production gate must check production mode');
 const {classifyV16}=await import('../src/lib/v16/public-gate.mjs');
 for(const pathname of ['/api/v15/orders','/api/v18/claim','/api/v18/options','/api/payments/ssl/ipn','/api/admin/products']){
  assert.equal(classifyV16({pathname,method:'POST',production:true}),'block',pathname);
 }
 assert.equal(classifyV16({pathname:'/checkout',method:'GET',production:true}),'launch');
 assert.equal(classifyV16({pathname:'/admin',method:'GET',production:true}),'launch');
 assert.equal(classifyV16({pathname:'/api/v18/options',method:'GET',production:true}),'block');
 assert.equal(classifyV16({pathname:'/api/v18/options',method:'GET',production:false}),'continue');
});
test('v18 database migration extends payment enum and stores claim data without removing records',()=>{
 const sql=fs.readFileSync(path.join(root,'scripts/v18/schema.sql'),'utf8');
 for(const k of ['manual_bkash','manual_nagad','v18_manual_claims','v18_manual_destinations','UNIQUE(method,transaction_ref)'])assert.ok(sql.includes(k));
 assert.ok(sql.includes('v18_cod_collections'));
 assert.ok(!/TRUNCATE|DELETE FROM|DROP TABLE/i.test(sql));
});

test('COD collection is marked paid only after the delivered order matches a courier remittance record',()=>{
 const cli=fs.readFileSync(path.join(root,'scripts/v18/manage.mjs'),'utf8');
 for(const needle of ['verify-cod','courier-ref','collected-amount','collection-ledger-checked',"payment_method!=='cod'","status!=='delivered'",'v18_cod_collections'])assert.ok(cli.includes(needle),needle);
});

test('manual claim request requires same-origin checkout authorization before accessing database',async()=>{
 const {POST}=await import('../src/app/api/v18/claim/route.js');
 const req=new Request('http://localhost:3000/api/v18/claim',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderId:'f'.repeat(36),transactionRef:'FAKE12345'})});
 const response=await POST(req);
 assert.equal(response.status,400);
 assert.deepEqual((await response.json()).ok,false);
});
