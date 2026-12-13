import {db} from '@/lib/db';

export async function financeOverview(){
 const sql=db();
 const [orders,manual,cod,daily]=await Promise.all([
  sql`SELECT COUNT(*)::int AS total,
   COUNT(*) FILTER(WHERE payment_status='paid' AND status NOT IN ('cancelled','expired','payment_init_failed'))::int AS paid_orders,
   COALESCE(SUM(total_bdt) FILTER(WHERE payment_status='paid' AND status NOT IN ('cancelled','expired','payment_init_failed')),0)::bigint AS paid_bdt,
   COUNT(*) FILTER(WHERE status IN('pending_cod','manual_review','awaiting_payment'))::int AS open_orders
   FROM v15_orders`,
  sql`SELECT COUNT(*)::int AS pending FROM v18_manual_claims WHERE status='pending'`,
  sql`SELECT COUNT(*)::int AS outstanding FROM v15_orders WHERE status='delivered' AND payment_method='cod' AND payment_status='unpaid'`,
  sql`SELECT created_at::date::text AS day,COUNT(*)::int AS orders,
    COALESCE(SUM(total_bdt) FILTER(WHERE payment_status='paid' AND status NOT IN ('cancelled','expired','payment_init_failed')),0)::bigint AS paid_bdt
    FROM v15_orders WHERE created_at>=NOW()-INTERVAL '14 days' GROUP BY created_at::date ORDER BY day DESC`
 ]);
 return {orders:orders[0],manual:manual[0],cod:cod[0],daily};
}
export async function recentActions(limit=40){
 return db()`SELECT audit_id,actor,action,subject,detail,created_at FROM v15_audit ORDER BY audit_id DESC LIMIT ${limit}`;
}
export async function paymentQueues(){
 const sql=db();
 const [claims,cod,ssl]=await Promise.all([
  sql`SELECT o.id::text AS id,o.customer_name,o.customer_email,o.total_bdt,o.payment_method,o.payment_status,
   o.status AS order_status,o.created_at,c.id::text AS claim_id,c.status AS claim_status,c.transaction_ref,c.sender_last4,
   c.created_at AS claim_created_at,d.receiver_number
   FROM v18_manual_claims c JOIN v15_orders o ON o.id=c.order_id
   JOIN v18_manual_destinations d ON d.order_id=o.id
   WHERE c.status='pending' ORDER BY c.created_at ASC LIMIT 100`,
  sql`SELECT id::text AS id,customer_name,customer_email,total_bdt,payment_method,status,payment_status,created_at
    FROM v15_orders WHERE payment_method='cod' AND status='delivered' AND payment_status='unpaid' ORDER BY created_at ASC LIMIT 100`,
  sql`SELECT o.id::text AS id,o.created_at,o.customer_name,o.total_bdt,o.status,o.payment_status,
     (SELECT COUNT(*)::int FROM v15_payment_events e WHERE e.order_id=o.id) AS events
     FROM v15_orders o WHERE o.payment_method='ssl' ORDER BY o.created_at DESC LIMIT 30`
 ]);
 return {claims,cod,ssl};
}
export async function orderDetails(id:string){
 const sql=db();
 const [orders,items,events,stock,audit,claims,cod]=await Promise.all([
  sql`SELECT id::text AS id,customer_name,customer_email,customer_phone,customer_address,region,
       status,payment_status,payment_method,subtotal_bdt,shipping_bdt,total_bdt,created_at,updated_at,expires_at
      FROM v15_orders WHERE id=${id}::uuid`,
  sql`SELECT product_id,title_at_sale,quantity,unit_price_bdt FROM v15_order_items WHERE order_id=${id}::uuid ORDER BY title_at_sale`,
  sql`SELECT result,created_at FROM v15_payment_events WHERE order_id=${id}::uuid ORDER BY event_id DESC`,
  sql`SELECT product_id,delta,reason,created_at FROM v15_stock_events WHERE order_id=${id}::uuid ORDER BY event_id DESC`,
  sql`SELECT actor,action,detail,created_at FROM v15_audit WHERE subject=${id} ORDER BY audit_id DESC LIMIT 50`,
  sql`SELECT method,status,transaction_ref,sender_last4,reviewed_at,review_note FROM v18_manual_claims WHERE order_id=${id}::uuid`,
  sql`SELECT courier_ref,amount_bdt,recorded_by,verified_at FROM v18_cod_collections WHERE order_id=${id}::uuid`
 ]);
 return {order:orders[0]??null,items,events,stock,audit,claim:claims[0]??null,cod:cod[0]??null};
}
