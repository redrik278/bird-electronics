import Link from 'next/link';
import {requireAdminPage} from '@/lib/admin/auth-v34';
import {paymentQueues} from '@/lib/admin/v37-data';
import {PaymentOperations,type ManualClaim,type CodDue,type SslRecord} from '@/components/admin/payment-operations';
import '@/components/admin/control-center.css';
export const dynamic='force-dynamic';
export default async function PaymentCenter(){await requireAdminPage();const q=await paymentQueues();
 const claims:ManualClaim[]=q.claims.map(r=>({...r,id:String(r.id),customer_name:String(r.customer_name),customer_email:String(r.customer_email),total_bdt:Number(r.total_bdt),payment_method:String(r.payment_method),payment_status:String(r.payment_status),order_status:String(r.order_status),created_at:new Date(r.created_at).toISOString(),claim_id:String(r.claim_id),claim_status:String(r.claim_status),transaction_ref:String(r.transaction_ref),sender_last4:r.sender_last4==null?null:String(r.sender_last4),claim_created_at:new Date(r.claim_created_at).toISOString(),receiver_number:String(r.receiver_number)}));
 const cod:CodDue[]=q.cod.map(r=>({id:String(r.id),customer_name:String(r.customer_name),customer_email:String(r.customer_email),total_bdt:Number(r.total_bdt),payment_method:String(r.payment_method),status:String(r.status),payment_status:String(r.payment_status),created_at:new Date(r.created_at).toISOString()}));
 const ssl:SslRecord[]=q.ssl.map(r=>({id:String(r.id),created_at:new Date(r.created_at).toISOString(),customer_name:String(r.customer_name),total_bdt:Number(r.total_bdt),status:String(r.status),payment_status:String(r.payment_status),events:Number(r.events)}));
 return <main className="container inner-page be34-page"><Link href="/admin">← Admin dashboard</Link><div className="page-eyebrow">PAYMENTS · AUDITED RECONCILIATION</div><h1>Payments & collections</h1><p className="page-intro">Review manual wallet claims, confirm remitted COD collections, and monitor online gateway notifications. Never mark a payment as paid until actual provider or courier records independently match. No automatic refunds, transfers, or charges occur here.</p><PaymentOperations claims={claims} cod={cod} ssl={ssl}/></main>;
}
