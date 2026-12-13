import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const original=process.env.DATABASE_URL;
if(!original)throw new Error('DATABASE_URL missing; no test database accessed');
const uri=new URL(original);
const host=uri.hostname.toLowerCase();
if(!['localhost','127.0.0.1','::1'].includes(host))throw new Error('SAFETY STOP: integration tests require a LOCAL PostgreSQL server');
const originalDb=decodeURIComponent(uri.pathname.replace(/^\//,''));
if(!originalDb||/test|qa/i.test(originalDb))throw new Error('SAFETY STOP: expected normal store DATABASE_URL; will derive dedicated test database name');
const testDbName='bird_electronics_v37_test';
uri.pathname='/'+testDbName;
if(!uri.pathname.endsWith('_test')||testDbName===originalDb)throw new Error('SAFETY STOP: refusing to use operational database');
process.env.DATABASE_URL=uri.toString();
process.env.NODE_ENV='test';
process.env.V15_ENABLE_ORDERS='true';process.env.V15_ENABLE_COD='true';
process.env.V15_SHIPPING_DHAKA_BDT='120';process.env.V15_SHIPPING_OUTSIDE_BDT='250';
process.env.V15_HASH_SECRET='v37-fake-qa-secret-'+crypto.randomBytes(32).toString('hex');
process.env.V15_PUBLIC_URL='https://qa.bird.invalid';
process.env.V15_ENABLE_SANDBOX_PAYMENTS='true';process.env.V15_PAYMENT_ENV='sandbox';
process.env.SSLCOMMERZ_STORE_ID='qa-fake-store';process.env.SSLCOMMERZ_STORE_PASSWORD='qa-fake-password';
for(const m of ['BKASH','NAGAD']){process.env['V18_ENABLE_MANUAL_'+m]='true';process.env['V18_'+m+'_RECEIVER_APPROVED']='true';process.env['V18_'+m+'_RECEIVER']=m==='BKASH'?'01712345678':'01812345678';}
const {default:postgres}=await import('postgres');
const bootstrap=postgres(process.env.DATABASE_URL,{max:1,prepare:false,connect_timeout:5});
let db;
let passed=0,failed=0;
const run=async(label,fn)=>{try{await fn();passed++;console.log('PASS',label);}catch(e){failed++;console.error('FAIL',label,':',e instanceof Error?e.message:String(e));}};
const expect=(cond,label)=>{if(!cond)throw Error(label);};
function uuid(){return crypto.randomUUID();}
function cart(productId,method='cod',phone='01712345678'){return {method,region:'dhaka',items:[{productId,quantity:1}],customer:{name:'v37 QA customer',email:'qa@bird.invalid',phone,address:'QA-only delivery address in Dhaka, Bangladesh'}};}
function idem(){return crypto.randomUUID();}
function makeProd(id,stock){return bootstrap`INSERT INTO v15_products(id,research_key,brand,model,title,category,image_rights_verified,warranty_verified,supplier_verified,price_bdt,stock_available,active,verified_at)
  VALUES(${id},${'v37-isolated-qa-'+id},'QA Brand','QA Model','Synthetic isolated QA item','televisions',true,true,true,15000,${stock},true,NOW())`;}
function idOf(result){return String(result.id);}
try{
 // Fails closed if test DB does not exist; the PowerShell runner creates it first.
 await bootstrap`SELECT 1`;
 for(const file of ['scripts/v15/schema.sql','scripts/v18/schema.sql']){
  const statements=fs.readFileSync(path.join(root,file),'utf8').split(/;\s*(?:\r?\n|$)/).map(s=>s.trim()).filter(Boolean);
  for(const stmt of statements)await bootstrap.unsafe(stmt);
 }
 const {createOrder,releaseReservation}=await import('../../src/lib/v15/orders.mjs');
 const {submitManualClaim}=await import('../../src/lib/v18/claims.mjs');
 const {reviewPayment}=await import('../../src/lib/admin/v37-payments.mjs');
 const {getDb,closeDb}=await import('../../src/lib/v15/db.mjs');
 const {POST:sslIpn}=await import('../../src/app/api/v15/payments/ssl/ipn/route.js');
 db=await getDb();const actor=uuid();
 const item=crypto.randomBytes(16).toString('hex');await makeProd(item,8);
 const uniqueRef='Q'+crypto.randomBytes(5).toString('hex').toUpperCase();
 const nagadRef='N'+crypto.randomBytes(5).toString('hex').toUpperCase();
 const courierRef='QA-'+crypto.randomBytes(6).toString('hex');
 const badCourierRef='QB-'+crypto.randomBytes(6).toString('hex');
 const eventIds=['EV'+crypto.randomBytes(5).toString('hex').toUpperCase(),'EV'+crypto.randomBytes(5).toString('hex').toUpperCase(),'EV'+crypto.randomBytes(5).toString('hex').toUpperCase()];
 let codId;
 await run('COD order reserves one item and computes server-side shipping',async()=>{
  const order=await createOrder(cart(item,'cod','01712345678'),idem());codId=idOf(order);
  const [r]=await db`SELECT status,payment_status,total_bdt FROM v15_orders WHERE id=${codId}::uuid`;
  const [p]=await db`SELECT stock_available FROM v15_products WHERE id=${item}`;
  expect(r.status==='pending_cod'&&r.payment_status==='unpaid'&&Number(r.total_bdt)===15120&&Number(p.stock_available)===7,'COD creation mismatch');
 });
 await run('Order idempotency does not reserve stock twice',async()=>{
  const key=idem(),a=await createOrder(cart(item,'cod','01711111111'),key),b=await createOrder(cart(item,'cod','01711111111'),key);
  expect(b.duplicate===true&&a.id===b.id,'idempotency key replay');
  const [events]=await db`SELECT COUNT(*)::int AS n FROM v15_stock_events WHERE order_id=${a.id}::uuid AND reason='reserved'`;
  expect(Number(events.n)===1,'duplicate reservation');
 });
 let manualId,manualReceipt;
 await run('Manual bKash order reserves stock but stays unpaid',async()=>{
  const result=await createOrder(cart(item,'manual_bkash','01722222222'),idem());manualId=idOf(result);manualReceipt=result.receiptToken;
  expect(result.status==='awaiting_payment'&&result.paymentInstructions?.method==='manual_bkash','manual order state');
 });
 await run('Customer claim enters review; duplicate claim blocked',async()=>{
  const claim=await submitManualClaim(manualId,manualReceipt,uniqueRef,'1234');expect(claim.status==='manual_review','claim not placed in review');
  let rejected=false;try{await submitManualClaim(manualId,manualReceipt,uniqueRef,'1234');}catch{rejected=true;}expect(rejected,'duplicate claim accepted');
 });
 await run('Mismatched ledger amount cannot confirm manual payment',async()=>{
  let rejected=false;try{await reviewPayment(db,manualId,{action:'verify_manual',confirm:true,providerChecked:true,evidence:'Checked QA merchant ledger on isolated test',ledgerReference:uniqueRef,ledgerAmount:15119},actor);}catch{rejected=true;}
  const [r]=await db`SELECT payment_status FROM v15_orders WHERE id=${manualId}::uuid`;
  expect(rejected&&r.payment_status==='review','unsafe approval');
 });
 await run('Exact independent bKash verification records paid and an audit event',async()=>{
  await reviewPayment(db,manualId,{action:'verify_manual',confirm:true,providerChecked:true,evidence:'Checked synthetic QA provider ledger and amount',ledgerReference:uniqueRef,ledgerAmount:15120},actor);
  const [r]=await db`SELECT payment_status,status FROM v15_orders WHERE id=${manualId}::uuid`;
  const [claim]=await db`SELECT status FROM v18_manual_claims WHERE order_id=${manualId}::uuid`;
  expect(r.payment_status==='paid'&&r.status==='confirmed'&&claim.status==='verified','manual verification mismatch');
 });
 await run('Verified manual claim cannot be approved twice',async()=>{let blocked=false;try{await reviewPayment(db,manualId,{action:'verify_manual',confirm:true,providerChecked:true,evidence:'Checked synthetic QA provider ledger and amount',ledgerReference:uniqueRef,ledgerAmount:15120},actor);}catch{blocked=true;}expect(blocked,'double approval accepted');});
 let nagadId,nagadReceipt;
 await run('Nagad order and claim are accepted without automatic payment',async()=>{
  const r=await createOrder(cart(item,'manual_nagad','01733333333'),idem());nagadId=idOf(r);nagadReceipt=r.receiptToken;
  await submitManualClaim(nagadId,nagadReceipt,nagadRef,'3456');
  const [o]=await db`SELECT payment_status FROM v15_orders WHERE id=${nagadId}::uuid`;expect(o.payment_status==='review','Nagad auto paid');
 });
 await run('Rejected Nagad claim releases reservation exactly once',async()=>{
  const [before]=await db`SELECT stock_available FROM v15_products WHERE id=${item}`;
  await reviewPayment(db,nagadId,{action:'reject_manual',confirm:true,evidence:'Synthetic test ledger transaction was not found',reason:'not_found'},actor);
  const [after]=await db`SELECT stock_available FROM v15_products WHERE id=${item}`;
  const [o]=await db`SELECT status,payment_status FROM v15_orders WHERE id=${nagadId}::uuid`;
  expect(Number(after.stock_available)===Number(before.stock_available)+1&&o.status==='cancelled'&&o.payment_status==='failed','stock release mismatch');
  let rejected=false;try{await reviewPayment(db,nagadId,{action:'reject_manual',confirm:true,evidence:'Synthetic test ledger transaction was not found',reason:'not_found'},actor);}catch{rejected=true;}expect(rejected,'double release accepted');
 });
 await run('Delivered COD becomes paid only after audited courier ledger check',async()=>{
  await db`UPDATE v15_orders SET status='delivered' WHERE id=${codId}::uuid`;
  const [before]=await db`SELECT payment_status FROM v15_orders WHERE id=${codId}::uuid`;
  expect(before.payment_status==='unpaid','COD paid prematurely');
  await reviewPayment(db,codId,{action:'verify_cod',confirm:true,courierChecked:true,evidence:'Checked synthetic courier remittance ledger and amount',courierReference:courierRef,ledgerAmount:15120},actor);
  const [after]=await db`SELECT payment_status FROM v15_orders WHERE id=${codId}::uuid`;
  expect(after.payment_status==='paid','COD collection missing');
 });
 await run('Unsafe courier remittance amount is rejected',async()=>{
  const order=await createOrder(cart(item,'cod','01744444444'),idem());await db`UPDATE v15_orders SET status='delivered' WHERE id=${order.id}::uuid`;
  let rejected=false;try{await reviewPayment(db,order.id,{action:'verify_cod',confirm:true,courierChecked:true,evidence:'Synthetic courier ledger did not match amount',courierReference:badCourierRef,ledgerAmount:2},actor);}catch{rejected=true;}expect(rejected,'bad courier remittance accepted');
 });
 await run('Concurrent checkout cannot oversell the last stock item',async()=>{
  const lastOne=crypto.randomBytes(16).toString('hex');await makeProd(lastOne,1);
  const requests=await Promise.allSettled([
   createOrder(cart(lastOne,'cod','01811111111'),idem()),
   createOrder(cart(lastOne,'cod','01822222222'),idem())
  ]);
  const succeeded=requests.filter(r=>r.status==='fulfilled').length;
  const failed=requests.filter(r=>r.status==='rejected').length;
  const [now]=await db`SELECT stock_available,active FROM v15_products WHERE id=${lastOne}`;
  expect(succeeded===1&&failed===1&&Number(now.stock_available)===0&&now.active===false,'concurrent oversell');
 });
 const origFetch=globalThis.fetch;
 let gatewayMode='good';
 globalThis.fetch=async(url,init)=>{
  const target=String(url);
  if(target.includes('/gwprocess/'))return gatewayMode==='fail-init'?Response.json({status:'FAILED'}):Response.json({status:'SUCCESS',GatewayPageURL:'https://sandbox.sslcommerz.com/gwprocess/v4/gw.php?Q=qa'});
  if(target.includes('validationserverAPI.php')){
   const orderTran=new URLSearchParams(globalThis.v37ValidatedTran||'');
   return Response.json({status:'VALID',tran_id:orderTran.get('tran_id'),amount:gatewayMode==='wrong_amount'?'1.00':'15120.00',currency:'BDT',risk_level:'0'});
  }
  throw new Error('QA mock blocked outbound request '+target);
 };
 let sslId,sslTran;
 try{
  await run('SSLCommerz sandbox initiation uses mocked provider; no external money movement',async()=>{
   const order=await createOrder(cart(item,'ssl','01755555555'),idem());sslId=idOf(order);
   const [row]=await db`SELECT gateway_tran_id,status FROM v15_orders WHERE id=${sslId}::uuid`;
   sslTran=row.gateway_tran_id;
   expect(order.gatewayUrl?.startsWith('https://sandbox.sslcommerz.com/')&&row.status==='awaiting_payment','SSL initiation');
  });
  await run('Mismatched provider amount cannot mark SSL order paid',async()=>{
   globalThis.v37ValidatedTran='tran_id='+encodeURIComponent(sslTran);gatewayMode='wrong_amount';
   const resp=await sslIpn(new Request('http://127.0.0.1/api/v15/payments/ssl/ipn',{method:'POST',body:new URLSearchParams({val_id:eventIds[0],tran_id:sslTran})}));
   const [row]=await db`SELECT payment_status FROM v15_orders WHERE id=${sslId}::uuid`;
   expect(resp.status===400&&row.payment_status==='unpaid','incorrect SSL approval');
  });
  await run('Valid server-side IPN marks SSL order paid, once',async()=>{
   gatewayMode='good';
   const req=()=>new Request('http://127.0.0.1/api/v15/payments/ssl/ipn',{method:'POST',body:new URLSearchParams({val_id:eventIds[1],tran_id:sslTran})});
   const resp=await sslIpn(req());const repeat=await sslIpn(req());
   const [row]=await db`SELECT payment_status,status FROM v15_orders WHERE id=${sslId}::uuid`;
   expect(resp.status===200&&repeat.status===200&&row.payment_status==='paid'&&row.status==='confirmed','valid SSL callback');
  });
  await run('Failed SSLCommerz initiation releases reserved stock',async()=>{
   gatewayMode='fail-init';
   const [before]=await db`SELECT stock_available FROM v15_products WHERE id=${item}`;
   let rejected=false;
   try{await createOrder(cart(item,'ssl','01777777777'),idem());}catch{rejected=true;}
   const [after]=await db`SELECT stock_available FROM v15_products WHERE id=${item}`;
   const [failedOrder]=await db`SELECT status,payment_status FROM v15_orders WHERE customer_phone='01777777777' ORDER BY created_at DESC LIMIT 1`;
   expect(rejected&&Number(after.stock_available)===Number(before.stock_available)&&failedOrder?.status==='payment_init_failed'&&failedOrder.payment_status==='failed','payment failure did not release stock');
   gatewayMode='good';
  });
  await run('Late IPN cannot resurrect released/expired order',async()=>{
   const r=await createOrder(cart(item,'ssl','01766666666'),idem());const [o]=await db`SELECT gateway_tran_id FROM v15_orders WHERE id=${r.id}::uuid`;
   await releaseReservation(db,r.id,'expired');
   globalThis.v37ValidatedTran='tran_id='+encodeURIComponent(o.gateway_tran_id);
   const res=await sslIpn(new Request('http://127.0.0.1/api/v15/payments/ssl/ipn',{method:'POST',body:new URLSearchParams({val_id:eventIds[2],tran_id:o.gateway_tran_id})}));
   const [now]=await db`SELECT status,payment_status FROM v15_orders WHERE id=${r.id}::uuid`;
   expect(res.status===200&&now.status==='expired'&&now.payment_status==='failed','expired order revived');
  });
 }finally{globalThis.fetch=origFetch;delete globalThis.v37ValidatedTran;}
 const [audit]=await db`SELECT COUNT(*)::int AS n FROM v15_audit WHERE actor=${actor}`;
 await run('Audit rows persisted for independently reviewed payments',async()=>expect(Number(audit.n)>=3,'audit trail incomplete'));
 console.log(`\nISOLATED PostgreSQL QA SUMMARY: ${passed} passed, ${failed} failed.`);
 console.log(`Test database: ${testDbName} (never the operational Bird Electronics database)`);
 console.log('SSLCommerz gateway was mocked; no real provider charges, settlements, or refunds were performed.');
 if(failed)process.exitCode=1;
}catch(e){console.error('ISOLATED QA FAILED:',e instanceof Error?e.message:String(e));process.exitCode=1;}
finally{if(db){const {closeDb}=await import('../../src/lib/v15/db.mjs');await closeDb();}await bootstrap.end({timeout:4});}
