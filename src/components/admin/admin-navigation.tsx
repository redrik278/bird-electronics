import Link from 'next/link';
import {LayoutDashboard,Package,ShoppingBag,WalletCards,Users,Image as ImageIcon,Settings2,BarChart3,ShieldCheck,Database} from 'lucide-react';
import './admin-navigation.css';
const items=[
 {label:'Overview',href:'/admin',icon:LayoutDashboard},
 {label:'Products',href:'/admin/verified-inventory',icon:Package},
 {label:'Orders',href:'/admin/orders',icon:ShoppingBag},
 {label:'Order requests',href:'/admin/order-requests',icon:ShoppingBag},
 {label:'Payments',href:'/admin/payments',icon:WalletCards},
 {label:'Customers',href:'/admin/customers',icon:Users},
 {label:'Images',href:'/admin/media',icon:ImageIcon},
 {label:'Store settings',href:'/admin/site-settings',icon:Settings2},
 {label:'Reports',href:'/admin/reports',icon:BarChart3},
 {label:'Audit trail',href:'/admin/audit',icon:ShieldCheck},
 {label:'Legacy tools',href:'/admin/legacy',icon:Database},
];
export function AdminNavigation(){return <nav className="be37-nav" aria-label="Admin management sections"><div className="be37-nav-inner">{items.map(item=>{const Icon=item.icon;return <Link key={item.href} href={item.href}><Icon size={15} aria-hidden="true"/>{item.label}</Link>;})}</div></nav>;}
