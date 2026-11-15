import {getDb,closeDb} from '../../src/lib/v15/db.mjs';
import {arg,requireConfirmation} from '../v15/_shared.mjs';
const action=process.argv[2];
function validId(id){if(!/^[a-f0-9-]{36}$/i.test(String(id||'')))throw new Error('Invalid order ID');return id;}
function actorName(){const actor=String(arg('actor')||'').trim();if(!/^[a-zA-Z0-9@._ -]{3,64}$/.test(actor))throw new Error('Specify operator name with --actor');return actor;}
try{
 const db=await getDb();
 if(action==='list-claims'){
  const r=await db`SELECT c.order_id,c.method,c.transaction_ref,c.sender_last4,c.created_at,o.total_bdt,d.receiver_number FROM v18_manual_claims c JOIN v15_orders o ON o.id=c.order_id JOIN v18_manual_destinations d ON d.order_id=o.id WHERE c.status='pending' ORDER BY c.created_at ASC LIMIT 100`;
  console.table(r);
 }else if(action==='verify-claim'){
  requireConfirmation();const id=validId(arg('id')),actor=actorName();
  if(!process.argv.includes('--provider-ledger-checked'))throw new Error('Provider transaction must be checked independently: --provider-ledger-checked');
  const recordedRef=String(arg('ledger-ref')||'').trim().toUpperCase();
  const recordedAmount=Number(arg('ledger-amount'));
  if(!/^[A-Z0-9]{6,32}$/.test(recordedRef)||!Number.isSafeInteger(recordedAmount)||recordedAmount<=0)throw new Error('Require --ledger-ref and --ledger-amount from provider ledger');
  await db.begin(async tx=>{
   const rows=await tx`SELECT o.id,o.status,o.payment_status,o.total_bdt,c.transaction_ref,c.status AS claim_status,c.method,d.receiver_number FROM v15_orders o JOIN v18_manual_claims c ON c.order_id=o.id JOIN v18_manual_destinations d ON d.order_id=o.id WHERE o.id=${id} FOR UPDATE OF o,c`;
   if(rows.length!==1||rows[0].status!=='manual_review'||rows[0].payment_status!=='review'||rows[0].claim_status!=='pending')throw new Error('Order is not pending manual payment verification');
   const row=rows[0];
   if(recordedRef!==row.transaction_ref||recordedAmount!==Number(row.total_bdt))throw new Error('Provider ledger reference/amount mismatch; do not mark paid');
   await tx`UPDATE v18_manual_claims SET status='verified',reviewed_by=${actor},reviewed_at=NOW(),review_note='Verified manually against receiving account provider ledger' WHERE order_id=${id}`;
   await tx`UPDATE v15_orders SET status='confirmed',payment_status='paid',updated_at=NOW() WHERE id=${id}`;
   await tx`INSERT INTO v15_audit(actor,action,subject,detail) VALUES(${actor},'verified-manual-payment',${id},${JSON.stringify({method:row.method,ledgerChecked:true,amount:recordedAmount})}::jsonb)`;
  });
  console.log('Verified manually against provider ledger; order confirmed:',id);
 }else if(action==='verify-cod'){
  requireConfirmation();const id=validId(arg('id')),actor=actorName();
  const courierRef=String(arg('courier-ref')||'').trim(),collected=Number(arg('collected-amount'));
  if(!process.argv.includes('--collection-ledger-checked'))throw new Error('Confirm actual courier remittance: --collection-ledger-checked');
  if(!/^[A-Za-z0-9._-]{4,64}$/.test(courierRef)||!Number.isSafeInteger(collected)||collected<=0)throw new Error('Specify provider courier reference and collected amount');
  await db.begin(async tx=>{
   const r=await tx`SELECT id,status,payment_method,payment_status,total_bdt FROM v15_orders WHERE id=${id} FOR UPDATE`;
   if(r.length!==1||r[0].payment_method!=='cod'||r[0].status!=='delivered'||r[0].payment_status!=='unpaid')throw new Error('COD collection must be a delivered and unpaid COD order');
   if(Number(r[0].total_bdt)!==collected)throw new Error('COD remittance does not match order total');
   await tx`INSERT INTO v18_cod_collections(order_id,courier_ref,amount_bdt,recorded_by) VALUES(${id},${courierRef},${collected},${actor})`;
   await tx`UPDATE v15_orders SET payment_status='paid',updated_at=NOW() WHERE id=${id}`;
   await tx`INSERT INTO v15_audit(actor,action,subject,detail) VALUES(${actor},'verified-cod-collection',${id},${JSON.stringify({courierRef,amount:collected,ledgerChecked:true})}::jsonb)`;
  });
  console.log('Verified COD collection after courier remittance:',id);
 }else if(action==='reject-claim'){
  requireConfirmation();const id=validId(arg('id')),actor=actorName(),reason=String(arg('reason')||'').trim();
  if(!['not_found','wrong_amount','duplicate','invalid','other'].includes(reason))throw new Error('Require --reason not_found|wrong_amount|duplicate|invalid|other');
  await db.begin(async tx=>{
   const rows=await tx`SELECT o.id,o.status,o.payment_status,c.status AS claim_status FROM v15_orders o JOIN v18_manual_claims c ON c.order_id=o.id WHERE o.id=${id} FOR UPDATE OF o,c`;
   if(rows.length!==1||rows[0].status!=='manual_review'||rows[0].payment_status!=='review'||rows[0].claim_status!=='pending')throw new Error('Claim not pending');
   const items=await tx`SELECT product_id,quantity FROM v15_order_items WHERE order_id=${id}`;
   for(const item of items){
    const inserted=await tx`INSERT INTO v15_stock_events(order_id,product_id,delta,reason) VALUES(${id},${item.product_id},${item.quantity},'released') ON CONFLICT DO NOTHING RETURNING event_id`;
    if(inserted.length)await tx`UPDATE v15_products SET stock_available=stock_available+${item.quantity},active=CASE WHEN price_bdt>0 AND supplier_verified AND image_rights_verified AND warranty_verified AND verified_at IS NOT NULL THEN TRUE ELSE active END,updated_at=NOW() WHERE id=${item.product_id}`;
   }
   await tx`UPDATE v18_manual_claims SET status='rejected',reviewed_by=${actor},reviewed_at=NOW(),review_note=${reason} WHERE order_id=${id}`;
   await tx`UPDATE v15_orders SET status='cancelled',payment_status='failed',updated_at=NOW() WHERE id=${id}`;
   await tx`INSERT INTO v15_audit(actor,action,subject,detail) VALUES(${actor},'rejected-manual-payment',${id},${JSON.stringify({reason})}::jsonb)`;
  });
  console.log('Claim rejected and reservation released:',id,'Reason:',reason);
 }else{
  throw new Error('Commands: list-claims | verify-cod --id UUID --actor NAME --courier-ref RECEIPT --collected-amount BDT --collection-ledger-checked --yes | verify-claim --id UUID --actor NAME --ledger-ref REF --ledger-amount BDT --provider-ledger-checked --yes | reject-claim --id UUID --actor NAME --reason not_found|wrong_amount|duplicate|invalid|other --yes');
 }
}catch(e){console.error('v18 manage:',e.message);process.exitCode=1;}finally{await closeDb();}
