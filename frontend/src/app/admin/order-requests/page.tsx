import Link from 'next/link';
import {requireAdminPage} from '@/lib/admin/auth-v34';
import {getManagedOrderRequestDb} from '@/lib/v48/order-management-db.mjs';
import {decodeStoredOrderItems} from '@/lib/v49/stored-order-items.mjs';
import {OrderRequestManager,type ManagedOrder} from '@/components/admin/order-request-manager';
import '@/components/admin/control-center.css';
export const dynamic='force-dynamic';

type StoredRow=Omit<ManagedOrder,'created_at'|'items'> & {created_at:Date;items_json:string};
export default async function OrderRequests(){
 await requireAdminPage();
 const db=await getManagedOrderRequestDb();
 const rows=await db`SELECT id::text,customer_name,customer_email,customer_phone,customer_address,
   region,preferred_method,items::text AS items_json,status,unit_prices_bdt,delivery_bdt,
   subtotal_bdt,total_bdt,created_at
   FROM bird_v47_order_requests ORDER BY created_at DESC LIMIT 150` as unknown as StoredRow[];
 const safeNumber=(x:unknown)=>x==null?null:Number(x);
 return <main className="container inner-page">
  <p><Link href="/admin">← Admin dashboard</Link></p>
  <div className="page-eyebrow">ALL CATALOG ORDERS</div>
  <h1>Manage order requests</h1>
  <p className="page-intro">Set a final selling price and delivery charge, confirm the order with the customer, and update fulfilment status. Payment confirmation is handled separately; these requests do not reserve stock.</p>
  {rows.length===0?<p>No order requests yet.</p>:rows.map(row=>{
   let items:ManagedOrder['items'];
   try { items=decodeStoredOrderItems(row.items_json) as ManagedOrder['items']; }
   catch { return <section key={row.id} role="alert" style={{border:'1px solid #c64040',padding:20,marginBottom:20}}>
    <h2>Order {String(row.id).slice(0,8)} — product details unavailable</h2>
    <p>The saved product list could not be read. No total is displayed and this order cannot be confirmed until its items are recovered.</p>
   </section>; }
   const order:ManagedOrder={...row,created_at:new Date(row.created_at).toISOString(),
    subtotal_bdt:safeNumber(row.subtotal_bdt),total_bdt:safeNumber(row.total_bdt),
    unit_prices_bdt:Array.isArray(row.unit_prices_bdt)?row.unit_prices_bdt:null,
    items};
   const rawDelivery=order.region==='dhaka'?process.env.V15_SHIPPING_DHAKA_BDT:process.env.V15_SHIPPING_OUTSIDE_BDT;
   const suggested=Number(rawDelivery);
   return <OrderRequestManager key={row.id} order={order} defaultDelivery={Number.isSafeInteger(suggested)&&suggested>=0?suggested:0}/>;
  })}
 </main>;
}
