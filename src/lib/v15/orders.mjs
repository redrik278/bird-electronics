import crypto from 'node:crypto';
import {getDb} from './db.mjs';
import {validateCart,computeTotal,shippingFee} from './rules.mjs';
import {secretHash} from './security.mjs';
import {initiatePayment} from './gateway.mjs';
import {getManualDestination,isManualMethod} from '../v18/manual.mjs';

export function featureCheck(method){
 if(process.env.V15_ENABLE_ORDERS!=='true')throw new Error('Verified order processing is not enabled');
 if(!process.env.V15_SHIPPING_DHAKA_BDT || !process.env.V15_SHIPPING_OUTSIDE_BDT)throw new Error('Approved shipping rates missing');
 if(method==='cod'&&process.env.V15_ENABLE_COD!=='true')throw new Error('Cash on delivery is not enabled');
 if(isManualMethod(method))getManualDestination(method);
 if(method==='ssl'&&process.env.V15_ENABLE_SANDBOX_PAYMENTS!=='true'&&process.env.V15_ENABLE_LIVE_PAYMENTS!=='true')throw new Error('Online payments are not enabled');
 if(process.env.NODE_ENV==='production'&&!String(process.env.V15_PUBLIC_URL||'').startsWith('https://'))throw new Error('HTTPS site URL is required');
}
export async function releaseReservation(db,orderId,newStatus='payment_init_failed'){
 await db.begin(async tx=>{
  const rows=await tx`SELECT id,status,payment_status FROM v15_orders WHERE id=${orderId} FOR UPDATE`;
  if(rows.length!==1||!['awaiting_payment','pending_cod'].includes(rows[0].status)||rows[0].payment_status!=='unpaid')return;
  const items=await tx`SELECT product_id,quantity FROM v15_order_items WHERE order_id=${orderId}`;
  for(const item of items){
   const inserted=await tx`INSERT INTO v15_stock_events(order_id,product_id,delta,reason) VALUES(${orderId},${item.product_id},${item.quantity},'released') ON CONFLICT DO NOTHING RETURNING event_id`;
   if(inserted.length)await tx`UPDATE v15_products SET stock_available=stock_available+${item.quantity},active=CASE WHEN price_bdt>0 AND supplier_verified AND image_rights_verified AND warranty_verified AND verified_at IS NOT NULL THEN TRUE ELSE active END,updated_at=NOW() WHERE id=${item.product_id}`;
  }
  await tx`UPDATE v15_orders SET status=${newStatus},payment_status='failed',updated_at=NOW() WHERE id=${orderId}`;
 });
}
export async function createOrder(raw,idempotencyKey){
 const cart=validateCart(raw);featureCheck(cart.method);
 const manualDestination=isManualMethod(cart.method)?getManualDestination(cart.method):null;
 if(cart.honeypot)throw new Error('Invalid checkout');
 if(!/^[a-zA-Z0-9-]{16,128}$/.test(idempotencyKey))throw new Error('Missing or invalid idempotency key');
 const fees={dhaka:Number(process.env.V15_SHIPPING_DHAKA_BDT),outside:Number(process.env.V15_SHIPPING_OUTSIDE_BDT)};
 const shipping=shippingFee(cart.region,fees);
 const idem=secretHash(`idempotency:${idempotencyKey}`);
 const phoneHash=secretHash(`phone:${cart.customer.phone}`);
 const db=await getDb();
 const receiptToken=crypto.randomBytes(32).toString('base64url');
 const receiptHash=secretHash(`receipt:${receiptToken}`);
 const orderId=crypto.randomUUID();
 const gatewayTranId='B'+crypto.randomBytes(12).toString('hex');
 // Database transaction serializes product stock deductions and per-phone request counts.
 const result=await db.begin(async tx=>{
  await tx`SELECT pg_advisory_xact_lock(hashtext(${phoneHash}))`;
  const old=await tx`SELECT id,status,payment_method,total_bdt,gateway_url FROM v15_orders WHERE idempotency_hash=${idem}`;
  if(old.length)return {id:old[0].id,status:old[0].status,total_bdt:old[0].total_bdt,gateway_url:old[0].gateway_url,duplicate:true};
  const attempts=await tx`SELECT COUNT(*)::INT AS attempts FROM v15_orders WHERE customer_phone_hash=${phoneHash} AND created_at>NOW()-INTERVAL '10 minutes'`;
  if(attempts[0].attempts>=5)throw new Error('Order attempt limit reached');
  const ids=cart.items.map(i=>i.productId).sort();
  const products=await tx`SELECT id,title,price_bdt,stock_available,active,image_rights_verified,warranty_verified FROM v15_products WHERE id=ANY(${ids}) ORDER BY id FOR UPDATE`;
  const total=computeTotal(products,cart.items,shipping);
  const status=(cart.method==='ssl'||manualDestination)?'awaiting_payment':'pending_cod';
  await tx`INSERT INTO v15_orders(id,idempotency_hash,gateway_tran_id,receipt_hash,customer_name,customer_email,customer_phone,customer_address,customer_phone_hash,region,payment_method,status,subtotal_bdt,shipping_bdt,total_bdt,expires_at)
   VALUES(${orderId},${idem},${gatewayTranId},${receiptHash},${cart.customer.name},${cart.customer.email},${cart.customer.phone},${cart.customer.address},${phoneHash},${cart.region},${cart.method},${status},${total.subtotal},${total.shipping},${total.total},${cart.method==='ssl'?new Date(Date.now()+30*60*1000):(manualDestination?new Date(Date.now()+2*60*60*1000):null)})`;
  if(manualDestination){
   await tx`INSERT INTO v18_manual_destinations(order_id,method,receiver_number) VALUES(${orderId},${cart.method},${manualDestination.receiver})`;
  }
  const byId=new Map(products.map(p=>[p.id,p]));
  for(const item of cart.items){
   const product=byId.get(item.productId);
   await tx`UPDATE v15_products SET stock_available=stock_available-${item.quantity},active=CASE WHEN stock_available-${item.quantity}<=0 THEN FALSE ELSE active END,updated_at=NOW() WHERE id=${item.productId}`;
   await tx`INSERT INTO v15_order_items(order_id,product_id,title_at_sale,quantity,unit_price_bdt) VALUES(${orderId},${item.productId},${product.title},${item.quantity},${product.price_bdt})`;
   await tx`INSERT INTO v15_stock_events(order_id,product_id,delta,reason) VALUES(${orderId},${item.productId},${-item.quantity},'reserved')`;
  }
  return {id:orderId,gateway_tran_id:gatewayTranId,status,total_bdt:total.total,receiptToken,duplicate:false};
 });
 if(result.duplicate)return result;
 if(cart.method==='ssl'){
  try{
   const gatewayUrl=await initiatePayment({id:result.id,gateway_tran_id:result.gateway_tran_id,total_bdt:result.total_bdt},cart.customer);
   await db`UPDATE v15_orders SET gateway_url=${gatewayUrl},updated_at=NOW() WHERE id=${result.id} AND status='awaiting_payment'`;
   return {...result,gatewayUrl};
  }catch(error){await releaseReservation(db,result.id);throw new Error('Online payment initiation failed; reservation released');}
 }
 if(manualDestination)return {...result,paymentInstructions:{method:cart.method,receiver:manualDestination.receiver,expiresInMinutes:120,warning:'Payment is not automatically verified. Submit your transaction reference after paying the approved business receiver.'}};
 return result;
}
