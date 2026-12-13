import '@/components/admin/control-center.css';
import Link from 'next/link';
import {db} from '@/lib/db';
import {requireAdminPage} from '@/lib/admin/auth-v34';
export const dynamic='force-dynamic';
export default async function Customers(){await requireAdminPage();const customers=await db()`SELECT customer_email,MAX(customer_name) AS name,MAX(customer_phone) AS phone,COUNT(*)::int AS orders,MAX(created_at) AS last_order FROM v15_orders GROUP BY customer_email ORDER BY last_order DESC LIMIT 100`;
 return <main className="container inner-page be34-page"><Link href="/admin">← Admin dashboard</Link><div className="page-eyebrow">CUSTOMER DIRECTORY</div><h1>Customers</h1><p className="page-intro">Customers observed in verified-checkout orders. This is an administrator-only directory; no marketing emails are sent and customer accounts are not modified.</p><div className="be34-table-scroll"><table><thead><tr><th>Customer</th><th>Email</th><th>Phone</th><th>Orders</th><th>Last order</th></tr></thead><tbody>{customers.map(r=><tr key={r.customer_email}><td>{r.name}</td><td>{r.customer_email}</td><td>{r.phone}</td><td>{r.orders}</td><td>{new Date(r.last_order).toLocaleDateString('en-BD')}</td></tr>)}</tbody></table>{customers.length===0&&<p className="be34-empty">No verified-checkout customers yet.</p>}</div></main>;
}
