'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import './v37-dashboard.css';
import {PackageCheck,ShoppingBag,WalletCards,Users,Settings2,ArrowUpRight,Image as ImageIcon,BarChart3} from 'lucide-react';
import {apiFetch} from '@/lib/api-client';

const n=(value:number)=>Number(value||0).toLocaleString('en-BD');
const links=[
  {name:'Products',detail:'Add and update sellable appliances, prices, and stock.',url:'/admin/products',icon:PackageCheck,tag:'Catalog'},
  {name:'Orders',detail:'Move paid and cash-on-delivery orders through fulfillment.',url:'/admin/orders',icon:ShoppingBag,tag:'Orders'},
  {name:'Payments',detail:'Record a cash collection after a delivered cash-on-delivery order.',url:'/admin/payments',icon:WalletCards,tag:'Collections'},
  {name:'Customers',detail:'See accounts that have registered on the store.',url:'/admin/customers',icon:Users,tag:'Accounts'},
  {name:'Product images',detail:'Upload a photo through the API, or paste an HTTPS image address.',url:'/admin/media',icon:ImageIcon,tag:'Photos'},
  {name:'Storefront appearance',detail:'Edit announcement text, the brand tagline, and the footer.',url:'/admin/site-settings',icon:Settings2,tag:'Copy'},
  {name:'Reports',detail:'See order totals from the live order list.',url:'/admin/reports',icon:BarChart3,tag:'Orders'},
];

type Counts={products:number;orders:number;customers:number;payments:number};

export default function ControlCenter(){
  const [counts,setCounts]=useState<Counts|null>(null);
  const [warning,setWarning]=useState('');
  useEffect(()=>{
    Promise.all([
      apiFetch('/api/admin/products').then(response=>response.json()),
      apiFetch('/api/admin/orders').then(response=>response.json()),
      apiFetch('/api/admin/customers').then(response=>response.json()),
      apiFetch('/api/admin/payments').then(response=>response.json()),
    ]).then(([products,orders,customers,payments])=>{
      setCounts({
        products:(products.products||[]).length,
        orders:(orders.orders||[]).length,
        customers:(customers.customers||[]).length,
        payments:(payments.payments||[]).filter((row:{payment_status?:string})=>row.payment_status!=='paid').length,
      });
    }).catch(()=>setWarning('The admin API is unavailable. Sign in again or check that the API is running.'));
  },[]);
  return <div className="be34-dashboard">
    <header className="be34-intro"><div><div className="page-eyebrow">STORE OPERATIONS</div><h1>Bird Electronics Admin</h1><p>Catalog, orders, photos, and storefront copy come from the FastAPI service.</p></div>
      <Link href="/" className="be34-lightlink">View storefront <ArrowUpRight size={16}/></Link></header>
    {warning&&<p role="alert" className="be34-alert">{warning}</p>}
    <div className="be34-stats">
      <div><PackageCheck/><span>Products</span><strong>{counts?n(counts.products):'—'}</strong></div>
      <div><ShoppingBag/><span>Recent orders</span><strong>{counts?n(counts.orders):'—'}</strong></div>
      <div><WalletCards/><span>Unpaid payments</span><strong>{counts?n(counts.payments):'—'}</strong></div>
      <div><Users/><span>Customers</span><strong>{counts?n(counts.customers):'—'}</strong></div>
    </div>
    <div className="be34-links">{links.map(link=>{const Icon=link.icon;return <Link href={link.url} className="be34-link" key={link.name}><div className="be34-link-top"><Icon size={25}/><span>{link.tag}</span></div><h3>{link.name}</h3><p>{link.detail}</p></Link>;})}</div>
  </div>;
}
