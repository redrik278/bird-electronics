import Link from 'next/link';
import {requireAdminPage} from '@/lib/admin/auth-v34';
import {getManagedOrderRequestDb} from '@/lib/v48/order-management-db.mjs';
import {OrderRequestManager,type ManagedOrder} from '@/components/admin/order-request-manager';
import '@/components/admin/control-center.css';
export const dynamic='force-dynamic';

type StoredRow=Omit<ManagedOrder,'created_at'> & {created_at:Date};
export default async function OrderRequests(){
 await requireAdminPage();
 const db=await getManagedOrderRequestDb();
 const rows=await db`SELECT id::text,customer_name,customer_email,customer_phone,customer_address,
   region,preferred_method,items,status,unit_prices_bdt,delivery_bdt,
   subtotal_bdt,total_bdt,created_at
   FROM bird_v47_order_requests ORDER BY created_at DESC LIMIT 150` as unknown as StoredRow[];
 const safeNumber=(x:unknown)=>x==null?null:Number(x);
 return <main className="container inner-page">
  <p><Link href="/admin">← Admin dashboard</Link></p>
  <div className="page-eyebrow">ALL CATALOG ORDERS</div>
  <h1>Manage order requests</h1>
  <p className="page-intro">Set a final selling price and delivery charge, confirm the order with the customer, and update fulfilment status. Payment confirmation is handled separately; these requests do not reserve stock.</p>
  {rows.length===0?<p>No order requests yet.</p>:rows.map(row=>{
   const order:ManagedOrder={...row,created_at:new Date(row.created_at).toISOString(),
    subtotal_bdt:safeNumber(row.subtotal_bdt),total_bdt:safeNumber(row.total_bdt),
    unit_prices_bdt:Array.isArray(row.unit_prices_bdt)?row.unit_prices_bdt:null,
    items:Array.isArray(row.items)?row.items:[]};
   const rawDelivery=order.region==='dhaka'?process.env.V15_SHIPPING_DHAKA_BDT:process.env.V15_SHIPPING_OUTSIDE_BDT;
   const suggested=Number(rawDelivery);
   return <OrderRequestManager key={row.id} order={order} defaultDelivery={Number.isSafeInteger(suggested)&&suggested>=0?suggested:0}/>;
  })}
 </main>;
}
