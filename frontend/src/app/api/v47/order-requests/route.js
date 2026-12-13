import crypto from 'node:crypto';
import {getResearchProducts} from '@/lib/catalog';
import {getOrderRequestDb} from '@/lib/v47/order-storage.mjs';
import {validateOrderRequest,resolveOrderRequestItems} from '@/lib/v47/order-requests.mjs';
import {normalizeRequestedItems} from '@/lib/v24/checkout-selection.mjs';
import {requireSameOrigin,readSmallJson,noStore,secretHash} from '@/lib/v15/security.mjs';
export const runtime='nodejs';

export async function POST(request){
 try{
  requireSameOrigin(request);
  if(process.env.V15_ENABLE_ORDERS!=='true')throw Error('Order processing is unavailable');
  const key=request.headers.get('idempotency-key')||'';
  if(!/^[a-zA-Z0-9-]{16,128}$/.test(key))throw Error('Invalid order request key');
  const raw=await readSmallJson(request,12_000);
  const selection=normalizeRequestedItems(raw?.items);
  const input=validateOrderRequest(raw,selection);
  const catalog=getResearchProducts();
  const known=new Set(catalog.map(x=>x.slug));
  const unresolvedSlugs=selection.filter(s=>s.slug&&!known.has(s.slug)).map(s=>s.slug);
  const unresolvedIds=selection.filter(s=>s.legacyId).map(s=>s.legacyId);
  const db=await getOrderRequestDb();
  let storeRows=[];
  if(unresolvedSlugs.length||unresolvedIds.length){
    const rows=await db`SELECT id::text,slug,title,brand,price_bdt AS price
      FROM products WHERE active=TRUE AND
        (slug=ANY(${unresolvedSlugs}) OR id::text=ANY(${unresolvedIds}))
        AND lower(trim(brand)) !~ '^(singer|rangs)([[:space:]]|$)'`;
    storeRows=rows;
  }
  const items=resolveOrderRequestItems(input.items,catalog,storeRows);
  const idHash=secretHash('v47-request:'+key);
  const phoneHash=secretHash('v47-phone:'+input.customer.phone);
  const result=await db.begin(async tx=>{
    await tx`SELECT pg_advisory_xact_lock(hashtext(${phoneHash}))`;
    const prev=await tx`SELECT id::text,status FROM bird_v47_order_requests WHERE idempotency_hash=${idHash}`;
    if(prev.length)return {orderId:prev[0].id,status:prev[0].status,duplicate:true};
    const recent=await tx`SELECT count(*)::int AS n FROM bird_v47_order_requests
      WHERE customer_phone_hash=${phoneHash} AND created_at>now()-interval '10 minutes'`;
    if(recent[0].n>=5)throw Error('Too many recent requests. Please contact the store.');
    const orderId=crypto.randomUUID();
    await tx`INSERT INTO bird_v47_order_requests
      (id,idempotency_hash,customer_name,customer_email,customer_phone,customer_phone_hash,
       customer_address,region,preferred_method,items)
      VALUES(${orderId},${idHash},${input.customer.name},${input.customer.email},
        ${input.customer.phone},${phoneHash},${input.customer.address},${input.region},
        ${input.method},${JSON.stringify(items)}::jsonb)`;
    return {orderId,status:'pending_confirmation',duplicate:false};
  });
  return noStore({ok:true,requestOnly:true,...result,message:'Order received. Bird Electronics will confirm the final price and delivery before payment. Do not send bKash or Nagad money yet.'},result.duplicate?200:201);
 }catch(e){
   const message=String(e?.message||'');
   const allow=['Invalid order request','Invalid order request key','Invalid delivery region','Invalid payment preference',
     'Empty or oversized order','Selected product not found in the live catalog',
     'Invalid selected cart','Invalid selected product','Invalid product quantity','Duplicate selected product',
     'Missing customer','Customer name must contain 2–120 characters','Invalid email',
     'Invalid Bangladesh mobile number','Delivery address must contain 12–600 characters',
     'Origin rejected','Checkout header missing','Request too large',
     'Too many recent requests. Please contact the store.'];
   const invalid=allow.includes(message);
   return noStore({ok:false,error:invalid?message:'Could not record order. Please try again.'},invalid?400:503);
 }
}
