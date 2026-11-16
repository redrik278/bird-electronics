import Link from 'next/link';
import {requireAdminPage} from '@/lib/admin/auth-v34';
import {getOrderRequestDb} from '@/lib/v47/order-storage.mjs';
import '@/components/admin/control-center.css';
export const dynamic='force-dynamic';

type RequestRow={id:string;customer_name:string;customer_email:string;customer_phone:string;customer_address:string;region:string;preferred_method:string;items: Array<{slug:string;title:string;brand:string;quantity:number;online_price_bdt:number|null}>;status:string;created_at:Date};
export default async function OrderRequests(){
 await requireAdminPage();
 const db=await getOrderRequestDb();
 const rows=await db`SELECT id::text,customer_name,customer_email,customer_phone,customer_address,
   region,preferred_method,items,status,created_at
   FROM bird_v47_order_requests ORDER BY created_at DESC LIMIT 150` as unknown as RequestRow[];
 return <main className="container inner-page">
  <p><Link href="/admin">← Admin dashboard</Link></p>
  <div className="page-eyebrow">ALL CATALOG ORDERS</div>
  <h1>Orders awaiting confirmation</h1>
  <p className="page-intro">Customers can order any listed product. Confirm the selling price and delivery terms with them before requesting payment. These requests have not reserved stock and are not marked paid.</p>
  {rows.length===0?<p>No pending order requests yet.</p>:rows.map(row=><section key={row.id} style={{border:'1px solid #ddd',borderRadius:12,padding:18,marginBottom:14}}>
   <h2 style={{fontSize:'1.12rem',marginBottom:6}}>Order {row.id.slice(0,8)} — {row.status.replaceAll('_',' ')}</h2>
   <p>{new Date(row.created_at).toLocaleString('en-BD',{timeZone:'Asia/Dhaka'})} · {row.region} · Preferred: {row.preferred_method.replaceAll('_',' ')}</p>
   <p><strong>{row.customer_name}</strong> · <a href={'tel:'+row.customer_phone}>{row.customer_phone}</a> · <a href={'mailto:'+row.customer_email}>{row.customer_email}</a></p>
   <p>{row.customer_address}</p>
   <ul>{(Array.isArray(row.items)?row.items:[]).map((item,i)=><li key={i}>
    {item.title} ({item.brand}) × {item.quantity} — {item.online_price_bdt?'Online listed ৳'+item.online_price_bdt.toLocaleString('en-BD'):'Price to confirm'}
   </li>)}</ul>
  </section>)}
 </main>;
}
