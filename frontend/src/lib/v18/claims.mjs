import {getDb} from '../v15/db.mjs';
import {safeEq,secretHash} from '../v15/security.mjs';
import {normalizeTransactionReference,validateSenderLast4,checkClaimEligibility} from './manual.mjs';
export async function submitManualClaim(orderId,receiptToken,reference,last4){
 if(!/^[0-9a-f-]{36}$/i.test(String(orderId||''))||!/^[-_a-zA-Z0-9]{40,}$/.test(String(receiptToken||'')))throw new Error('Invalid receipt credentials');
 const normalized=normalizeTransactionReference(reference),senderLast4=validateSenderLast4(last4);
 const db=await getDb();
 return db.begin(async tx=>{
  const rows=await tx`SELECT id,receipt_hash,status,payment_status,payment_method,expires_at FROM v15_orders WHERE id=${orderId} FOR UPDATE`;
  if(rows.length!==1||!safeEq(rows[0].receipt_hash,secretHash('receipt:'+receiptToken)))throw new Error('Invalid receipt credentials');
  checkClaimEligibility(rows[0]);
  const d=await tx`SELECT receiver_number FROM v18_manual_destinations WHERE order_id=${orderId} AND method=${rows[0].payment_method}`;
  if(d.length!==1)throw new Error('Payment receiver not configured');
  const exists=await tx`SELECT id FROM v18_manual_claims WHERE order_id=${orderId}`;
  if(exists.length)throw new Error('A payment claim already exists');
  const added=await tx`INSERT INTO v18_manual_claims(order_id,method,transaction_ref,sender_last4,status) VALUES(${orderId},${rows[0].payment_method},${normalized},${senderLast4},'pending') RETURNING id`;
  await tx`UPDATE v15_orders SET status='manual_review',payment_status='review',updated_at=NOW() WHERE id=${orderId}`;
  await tx`INSERT INTO v15_audit(actor,action,subject,detail) VALUES('customer-receipt','manual-payment-claim',${orderId},${JSON.stringify({method:rows[0].payment_method,referenceSubmitted:true})}::jsonb)`;
  return {ok:true,claimId:added[0].id,status:'manual_review',paymentStatus:'review',message:'Claim received. Payment is NOT verified; our team must match it against the actual provider record.'};
 });
}
