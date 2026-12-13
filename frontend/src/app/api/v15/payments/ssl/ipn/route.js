import {getDb} from '../../../../../../lib/v15/db.mjs';
import {validateNotification} from '../../../../../../lib/v15/gateway.mjs';
import {noStore,readSmallText} from '../../../../../../lib/v15/security.mjs';

export async function POST(request){
 try{
  if(process.env.V15_ENABLE_ORDERS!=='true')return noStore({ok:false},503);
  if(Number(request.headers.get('content-length')||0)>10_000)return noStore({ok:false},413);
  const raw=await readSmallText(request,10_000);
  const form=new URLSearchParams(raw);
  const valId=form.get('val_id')||''; const gatewayTranId=form.get('tran_id')||'';
  if(!/^[A-Za-z0-9]{5,90}$/.test(valId)||!/^B[a-f0-9]{24}$/.test(gatewayTranId))return noStore({ok:false},400);
  const db=await getDb();
  const records=await db`SELECT id,gateway_tran_id,total_bdt,status,payment_status,expires_at FROM v15_orders WHERE gateway_tran_id=${gatewayTranId} AND payment_method='ssl'`;
  if(!records.length)return noStore({ok:false},404);
  const orderId=records[0].id;const {checks}=await validateNotification(valId,records[0]);
  if(!checks.success||!checks.transactionMatches||!checks.amountMatches||!checks.currencyMatches)return noStore({ok:false},400);
  await db.begin(async tx=>{
   const q=await tx`SELECT id,status,payment_status,expires_at FROM v15_orders WHERE id=${orderId} FOR UPDATE`;
   if(!q.length)return;
   const status=q[0];
   const expired=status.expires_at&&new Date(status.expires_at).getTime()<Date.now();
   const currentReservation=status.status==='awaiting_payment'&&status.payment_status==='unpaid'&&!expired;
   const safeToConfirm=currentReservation&&!checks.risky;
   await tx`INSERT INTO v15_payment_events(order_id,validation_id,result) VALUES(${orderId},${valId},${safeToConfirm?'verified':'manual_review'}) ON CONFLICT DO NOTHING`;
   if(status.payment_status==='paid')return;
   if(safeToConfirm){
    await tx`UPDATE v15_orders SET status='confirmed',payment_status='paid',updated_at=NOW() WHERE id=${orderId}`;
   }else if(currentReservation){
    // A provider risk flag must be reviewed; it is not a verified payment.
    await tx`UPDATE v15_orders SET status='manual_review',payment_status='review',updated_at=NOW() WHERE id=${orderId}`;
   }else{
    // A late notification must NEVER resurrect an expired/cancelled reservation.
    // The original status and stock events stay untouched for manual investigation.
    await tx`INSERT INTO v15_audit(actor,action,subject,detail) VALUES('ssl-provider','late-or-repeat-ssl-notification',${orderId},${JSON.stringify({orderStatus:status.status,expired:Boolean(expired),providerRisk:Boolean(checks.risky)})}::jsonb)`;
   }
  });
  return noStore({ok:true});
 }catch{return noStore({ok:false},503);}
}
