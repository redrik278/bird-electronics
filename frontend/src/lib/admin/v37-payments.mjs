/** Bird v37: Independently attested manual reconciliation. Never calls a payment provider or fabricates a receipt. */
export const reviewReasons=Object.freeze(['not_found','wrong_amount','duplicate','invalid','other']);
const refPattern=/^[A-Z0-9]{6,32}$/;
const courierPattern=/^[A-Za-z0-9._-]{4,64}$/;
export function parseReviewAction(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Invalid payment review');
 const action=String(input.action||'');
 if(!['verify_manual','reject_manual','verify_cod'].includes(action))throw new Error('Unsupported payment action');
 if(input.confirm!==true)throw new Error('Explicit confirmation required');
 const note=String(input.evidence||'').trim();
 if(note.length<12||note.length>240||/[\u0000-\u001f\u007f]/.test(note))throw new Error('Enter a safe ledger-check note (12–240 characters)');
 if(action==='reject_manual'){
  const reason=String(input.reason||'');if(!reviewReasons.includes(reason))throw new Error('Choose a rejection reason');
  return {action,reason,evidence:note};
 }
 if(action==='verify_manual'){
  if(input.providerChecked!==true)throw new Error('Check the actual provider ledger first');
  const ref=String(input.ledgerReference||'').trim().toUpperCase();
  const amount=Number(input.ledgerAmount);
  if(!refPattern.test(ref))throw new Error('Enter the provider-ledger reference');
  if(!Number.isSafeInteger(amount)||amount<=0||amount>50_000_000)throw new Error('Enter the exact provider-ledger amount');
  return {action,ledgerReference:ref,ledgerAmount:amount,evidence:note};
 }
 if(input.courierChecked!==true)throw new Error('Check the actual courier remittance first');
 const courierRef=String(input.courierReference||'').trim();
 const amount=Number(input.ledgerAmount);
 if(!courierPattern.test(courierRef))throw new Error('Enter the courier remittance reference');
 if(!Number.isSafeInteger(amount)||amount<=0||amount>50_000_000)throw new Error('Enter the exact courier remittance amount');
 return {action,courierReference:courierRef,ledgerAmount:amount,evidence:note};
}
export function requireManualClaimReady(row,action){
 if(!row||!['manual_bkash','manual_nagad'].includes(row.payment_method)||row.status!=='manual_review'||row.payment_status!=='review'||row.claim_status!=='pending')throw new Error('Manual claim is not pending review');
 if(action.action==='verify_manual'){
  if(action.ledgerReference!==String(row.transaction_ref||'').toUpperCase())throw new Error('Provider ledger reference does not match customer claim');
  if(action.ledgerAmount!==Number(row.total_bdt))throw new Error('Provider ledger amount does not match the order total');
 }
 return true;
}
export function requireCodReady(row,action){
 if(!row||row.payment_method!=='cod'||row.status!=='delivered'||row.payment_status!=='unpaid')throw new Error('COD remittance requires a delivered, unpaid COD order');
 if(action.ledgerAmount!==Number(row.total_bdt))throw new Error('Courier remittance does not equal the order total');
 return true;
}
/** All state changes in one SQL transaction with row locks and an audit trail. */
export async function reviewPayment(db,orderId,raw,actor){
 if(!/^[a-f\d]{8}-([a-f\d]{4}-){3}[a-f\d]{12}$/i.test(String(orderId)))throw new Error('Invalid order ID');
 if(!/^[a-f\d-]{36}$/i.test(String(actor)))throw new Error('Invalid administrator');
 const action=parseReviewAction(raw);
 return db.begin(async tx=>{
  if(action.action==='verify_cod'){
   const r=await tx`SELECT id,status,payment_method,payment_status,total_bdt FROM v15_orders WHERE id=${orderId}::uuid FOR UPDATE`;
   if(!r.length)throw new Error('Order not found');
   requireCodReady(r[0],action);
   await tx`INSERT INTO v18_cod_collections(order_id,courier_ref,amount_bdt,recorded_by) VALUES(${orderId}::uuid,${action.courierReference},${action.ledgerAmount},${actor})`;
   await tx`UPDATE v15_orders SET payment_status='paid',updated_at=NOW() WHERE id=${orderId}::uuid`;
   await tx`INSERT INTO v15_audit(actor,action,subject,detail) VALUES(${actor},'verified-cod-collection',${orderId},${JSON.stringify({courierRef:action.courierReference,amount:action.ledgerAmount,ledgerChecked:true,evidence:action.evidence})}::jsonb)`;
   return {ok:true,action:action.action,orderId};
  }
  const r=await tx`SELECT o.id,o.status,o.payment_status,o.payment_method,o.total_bdt,c.id AS claim_id,c.status AS claim_status,c.transaction_ref,c.method FROM v15_orders o JOIN v18_manual_claims c ON c.order_id=o.id WHERE o.id=${orderId}::uuid FOR UPDATE OF o,c`;
  if(!r.length)throw new Error('Manual claim not found');
  requireManualClaimReady(r[0],action);
  if(action.action==='verify_manual'){
   await tx`UPDATE v18_manual_claims SET status='verified',reviewed_by=${actor},reviewed_at=NOW(),review_note=${action.evidence} WHERE order_id=${orderId}::uuid`;
   await tx`UPDATE v15_orders SET status='confirmed',payment_status='paid',updated_at=NOW() WHERE id=${orderId}::uuid`;
   await tx`INSERT INTO v15_audit(actor,action,subject,detail) VALUES(${actor},'verified-manual-payment',${orderId},${JSON.stringify({method:r[0].method,amount:action.ledgerAmount,referenceChecked:true,providerLedgerChecked:true,evidence:action.evidence})}::jsonb)`;
  }else{
   const items=await tx`SELECT product_id,quantity FROM v15_order_items WHERE order_id=${orderId}::uuid`;
   for(const item of items){
    const created=await tx`INSERT INTO v15_stock_events(order_id,product_id,delta,reason) VALUES(${orderId}::uuid,${item.product_id},${item.quantity},'released') ON CONFLICT DO NOTHING RETURNING event_id`;
    if(created.length)await tx`UPDATE v15_products SET stock_available=stock_available+${item.quantity},active=CASE WHEN price_bdt>0 AND supplier_verified AND image_rights_verified AND warranty_verified AND verified_at IS NOT NULL THEN TRUE ELSE active END,updated_at=NOW() WHERE id=${item.product_id}`;
   }
   await tx`UPDATE v18_manual_claims SET status='rejected',reviewed_by=${actor},reviewed_at=NOW(),review_note=${action.reason+': '+action.evidence} WHERE order_id=${orderId}::uuid`;
   await tx`UPDATE v15_orders SET status='cancelled',payment_status='failed',updated_at=NOW() WHERE id=${orderId}::uuid`;
   await tx`INSERT INTO v15_audit(actor,action,subject,detail) VALUES(${actor},'rejected-manual-payment',${orderId},${JSON.stringify({reason:action.reason,evidence:action.evidence,stockReleased:true})}::jsonb)`;
  }
  return {ok:true,action:action.action,orderId};
 });
}
