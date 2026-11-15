import {createOrder} from '../../../../lib/v15/orders.mjs';
import {readSmallJson,requireSameOrigin,noStore} from '../../../../lib/v15/security.mjs';

export async function POST(request){
 try{
  requireSameOrigin(request);
  const data=await readSmallJson(request);
  const key=request.headers.get('idempotency-key')||'';
  const result=await createOrder(data,key);
  return noStore({ok:true,orderId:result.id,status:result.status,total_bdt:result.total_bdt,receiptToken:result.receiptToken||null,gatewayUrl:result.gatewayUrl||null,paymentInstructions:result.paymentInstructions||null,duplicate:result.duplicate},result.duplicate?200:201);
 }catch(error){
  // Never leak DB, gateway details, credentials, or internal SQL to the client.
  const msg=String(error?.message||'');
  const allowed=['Missing or invalid idempotency key','Invalid payment method','Invalid delivery region','Invalid item or duplicated product','Cart must have 1–25 distinct products','Customer name must contain 2–120 characters','Invalid email','Invalid Bangladesh mobile number','Delivery address must contain 12–600 characters','Origin rejected','Checkout header missing','Invalid checkout','Request too large','Order attempt limit reached','Product unavailable or insufficient verified stock','Verified order processing is not enabled','Cash on delivery is not enabled','Online payments are not enabled','Approved shipping rates missing','Manual payment method is not approved or configured'];
  return noStore({ok:false,error:allowed.includes(msg)?msg:'Checkout temporarily unavailable'},allowed.includes(msg)?400:503);
 }
}
