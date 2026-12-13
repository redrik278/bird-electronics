import {db} from '@/lib/db';

export async function adminSummary(){
 const sql=db();
 const [product,order,claim,customers,legacy]=await Promise.all([
   sql`SELECT COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE price_bdt>0)::int AS priced,
         COUNT(*) FILTER (WHERE active AND stock_available>0)::int AS sellable,
         COUNT(*) FILTER (WHERE NOT active)::int AS drafts FROM v15_products`,
   sql`SELECT COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE status IN ('pending_cod','awaiting_payment','manual_review'))::int AS attention,
         COALESCE(SUM(total_bdt) FILTER (WHERE status NOT IN ('cancelled','expired','payment_init_failed')),0)::bigint AS value_bdt
         FROM v15_orders`,
   sql`SELECT COUNT(*) FILTER (WHERE status='pending')::int AS pending FROM v18_manual_claims`,
   sql`SELECT COUNT(DISTINCT customer_email)::int AS customers FROM v15_orders`,
   sql`SELECT (SELECT COUNT(*)::int FROM products) AS products, (SELECT COUNT(*)::int FROM orders) AS orders`
 ]);
 return {product:product[0],order:order[0],claim:claim[0],customers:customers[0],legacy:legacy[0]};
}

export async function recentV15Orders(limit=80){
 const sql=db();
 return sql`SELECT o.id::text AS id,o.customer_name,o.customer_email,o.customer_phone,
 o.region,o.status,o.payment_method,o.payment_status,o.total_bdt,o.created_at,
 c.status AS claim_status,c.transaction_ref,
 COALESCE((SELECT STRING_AGG(i.title_at_sale||' ×'||i.quantity,', ' ORDER BY i.title_at_sale)
 FROM v15_order_items i WHERE i.order_id=o.id),'') AS item_summary
 FROM v15_orders o LEFT JOIN v18_manual_claims c ON c.order_id=o.id
 ORDER BY o.created_at DESC LIMIT ${limit}`;
}
