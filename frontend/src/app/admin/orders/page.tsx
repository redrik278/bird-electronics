import '@/components/admin/control-center.css';
import Link from 'next/link';
import {requireAdminPage} from '@/lib/admin/auth-v34';
import {recentV15Orders} from '@/lib/admin/data-v34';
import {OrderConsole} from '@/components/admin/order-console';
import type {Order} from '@/components/admin/order-console';
export const dynamic='force-dynamic';
export default async function Orders(){await requireAdminPage();const rows=await recentV15Orders();const orders:Order[]=rows.map(r=>({
 id:String(r.id??''),customer_name:String(r.customer_name??''),customer_email:String(r.customer_email??''),customer_phone:String(r.customer_phone??''),
 region:String(r.region??''),status:String(r.status??''),payment_method:String(r.payment_method??''),payment_status:String(r.payment_status??''),
 total_bdt:Number(r.total_bdt??0),created_at:new Date(r.created_at).toISOString(),
 claim_status:r.claim_status==null?null:String(r.claim_status),transaction_ref:r.transaction_ref==null?null:String(r.transaction_ref),
 item_summary:String(r.item_summary??'')
}));return <main className="container inner-page be34-page"><Link href="/admin">← Admin dashboard</Link><div className="page-eyebrow">REAL CHECKOUT ORDERS</div><h1>Orders & fulfillment</h1><p className="page-intro">The newest verified-checkout orders from <code>v15_orders</code>. COD orders can be confirmed, then orders can be marked shipped and delivered. Manual wallet claims must be verified independently; this screen cannot turn a claim into paid status.</p><OrderConsole initial={orders}/></main>;}
