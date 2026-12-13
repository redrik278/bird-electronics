import Link from 'next/link';
import './v37-dashboard.css';
import {PackageCheck,ShoppingBag,WalletCards,Users,Settings2,Truck,ShieldCheck,BarChart3,ArrowUpRight,Database,LayoutDashboard,Image as ImageIcon} from 'lucide-react';
import {adminSummary,recentV15Orders} from '@/lib/admin/data-v34';
import {financeOverview} from '@/lib/admin/v37-data';

const n=(v:unknown)=>Number(v||0).toLocaleString('en-BD');
const links=[
  {name:'Verified inventory',detail:'Edit real checkout prices, stock, product verification and publish status.',url:'/admin/verified-inventory',icon:PackageCheck,tag:'Live checkout data'},
  {name:'Orders & fulfillment',detail:'Review v15 orders, payment status and controlled shipping updates.',url:'/admin/orders',icon:ShoppingBag,tag:'Real order records'},
  {name:'Payments & reconciliation',detail:'Review manual wallet claims, independently verify collections and audit COD remittances.',url:'/admin/payments',icon:WalletCards,tag:'Audited payment operations'},
  {name:'Storefront appearance',detail:'Edit announcement text, brand tagline and footer description.',url:'/admin/site-settings',icon:Settings2,tag:'Live storefront copy'},
  {name:'Product images',detail:'Set licensed or original product image URLs with an audit trail.',url:'/admin/media',icon:ImageIcon,tag:'Verified catalog media'},
  {name:'Customers',detail:'Review customer order history without changing account permissions.',url:'/admin/customers',icon:Users,tag:'Read-only'},
  {name:'Sales & order reports',detail:'See paid versus pending orders and daily results without counting uncollected COD as revenue.',url:'/admin/reports',icon:BarChart3,tag:'Paid-order reporting'},
  {name:'Audit trail',detail:'Review recorded product, order, shipping and payment operations.',url:'/admin/audit',icon:ShieldCheck,tag:'Read-only logs'},
  {name:'Original admin tools',detail:'Keep the older products/orders editor accessible for legacy records.',url:'/admin/legacy',icon:Database,tag:'Legacy tables'},

];
export default async function ControlCenter(){
 let summary:Awaited<ReturnType<typeof adminSummary>>|null=null;
 let warning='';
 let finance:Awaited<ReturnType<typeof financeOverview>>|null=null;
 let recent: Array<Awaited<ReturnType<typeof recentV15Orders>>[number]> = [];
 try{[summary,finance,recent]=await Promise.all([adminSummary(),financeOverview(),recentV15Orders(6)]);}catch{warning='Some live database metrics are unavailable. Check PostgreSQL and the v15/v18 migrations.';}
 return <div className="be34-dashboard">
  <header className="be34-intro"><div><div className="page-eyebrow">STORE OPERATIONS · CONTROL CENTER</div><h1>Bird Electronics Admin</h1><p>Run your catalog, orders, verified payments, storefront content, customers, reports and audit history from one place.</p></div>
    <Link href="/" className="be34-lightlink" target="_blank">View storefront <ArrowUpRight size={16}/></Link></header>
  {warning&&<p role="alert" className="be34-alert">{warning}</p>}
  <div className="be34-stats">
   <div><PackageCheck/><span>Published, stocked products</span><strong>{summary?n(summary.product.sellable):'—'}</strong><small>{summary?n(summary.product.priced):'—'} with saved prices</small></div>
   <div><ShoppingBag/><span>Verified-checkout orders</span><strong>{summary?n(summary.order.total):'—'}</strong><small>{summary?n(summary.order.attention):'—'} awaiting attention</small></div>
   <div><WalletCards/><span>Manual claims needing review</span><strong>{summary?n(summary.claim.pending):'—'}</strong><small>Provider verification required</small></div>
   <div><Users/><span>Unique order emails</span><strong>{summary?n(summary.customers.customers):'—'}</strong><small>Based on verified checkout</small></div>
  </div>
  {finance&&<div className="be37-finance"><div><strong>৳{n(finance.orders.paid_bdt)}</strong><span>Recorded paid order value (not unpaid COD or pending wallet claims)</span></div><div><strong>{n(finance.cod.outstanding)}</strong><span>Delivered COD collections awaiting actual remittance</span></div></div>}
  {recent.length>0&&<section className="be37-recent"><div className="be34-section-title"><h2>Latest customer orders</h2><Link href="/admin/orders">See all orders →</Link></div><div className="be34-table-scroll"><table><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead><tbody>{recent.map(o=><tr key={String(o.id)}><td><Link href={'/admin/orders/'+String(o.id)}>{String(o.id).slice(0,8).toUpperCase()}</Link></td><td>{String(o.customer_name)}</td><td>৳{n(o.total_bdt)}</td><td>{String(o.payment_status)}</td><td>{String(o.status)}</td></tr>)}</tbody></table></div></section>}
  <div className="be34-section-title"><h2>Manage your store</h2><p>Manage live checkout records, payment reconciliation and operational reports. Legacy records remain separated.</p></div>
  <div className="be34-links">{links.map(l=>{const Icon=l.icon;return <Link href={l.url} className="be34-link" key={l.name}><div className="be34-link-top"><Icon size={25}/><span>{l.tag}</span></div><h3>{l.name}</h3><p>{l.detail}</p><div className="be34-enter">Open section <ArrowUpRight size={16}/></div></Link>})}</div>
  <div className="be34-note"><div><ShieldCheck size={22}/><strong>Safety by design</strong></div><p>Customer orders and payment status are not editable shortcuts. The Orders section supports only auditable fulfillment transitions. Wallet claims require independent receiving-account ledger checks; COD requires courier remittance before payment can be marked paid. The public prelaunch gate is unchanged.</p></div>
  <div className="be34-bottom"><span><LayoutDashboard size={16}/> Merchant overview</span><span><Truck size={16}/> Shipping prices remain in protected environment settings</span><span><BarChart3 size={16}/> Figures use live database records</span></div>
 </div>;
}
