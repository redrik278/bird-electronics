import {db,databaseEnabled} from './db';
import {validatePayment} from './payments';
export async function confirmPayment(valId:string,transactionId:string){
 if(!databaseEnabled()||!valId||valId.length>100||!transactionId||!/^[0-9a-f-]{36}$/i.test(transactionId))return 'invalid';
 const result=await validatePayment(valId);
 if(!['VALID','VALIDATED'].includes(String(result.status)))return 'invalid';
 if(result.tran_id!==transactionId)return 'invalid';
 if(result.currency&&result.currency!=='BDT'&&result.currency_type!=='BDT')return 'invalid';
 return await db().begin(async tx=>{
 const rows=await tx`SELECT status,total_bdt,payment_method FROM orders WHERE id=${transactionId}::uuid FOR UPDATE`;
 const order=rows[0];if(!order||order.payment_method!=='sslcommerz')return 'invalid';
 if(Math.abs(Number(result.amount)-Number(order.total_bdt))>0.01)return 'invalid';
 if(order.status==='paid')return 'paid';
 if(order.status!=='pending_payment')return 'expired';
 if(String(result.risk_level)==='1'){
  await tx`UPDATE orders SET status='payment_review',updated_at=NOW() WHERE id=${transactionId}::uuid`;
  return 'review';
 }
 await tx`INSERT INTO payment_events(order_id,gateway,transaction_ref,validation_id,amount_bdt,status) VALUES(${transactionId}::uuid,'sslcommerz',${transactionId},${valId},${Number(order.total_bdt)},'validated') ON CONFLICT (gateway,validation_id) DO NOTHING`;
 await tx`UPDATE orders SET status='paid',paid_at=NOW(),updated_at=NOW() WHERE id=${transactionId}::uuid`;
 return 'paid';
 });
}
