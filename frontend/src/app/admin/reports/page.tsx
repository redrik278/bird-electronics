'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import '@/components/admin/control-center.css';
import {AdminGate} from '@/components/admin/admin-gate';
import {apiFetch} from '@/lib/api-client';

type Order={total_bdt:number;payment_status:string;status:string};

function Reports(){
  const [orders,setOrders]=useState<Order[]>([]);
  useEffect(()=>{apiFetch('/api/admin/orders').then(response=>response.json()).then(body=>setOrders(body.orders||[])).catch(()=>setOrders([]));},[]);
  const paid=orders.filter(order=>order.payment_status==='paid');
  const paidTotal=paid.reduce((sum,order)=>sum+Number(order.total_bdt||0),0);
  return <main className="container inner-page be34-page"><Link href="/admin">← Admin dashboard</Link><h1>Orders and payments</h1>
    <div className="be34-stats"><div><span>Orders in this list</span><strong>{orders.length}</strong></div><div><span>Recorded paid</span><strong>{paid.length}</strong></div><div><span>Paid value</span><strong>৳{paidTotal.toLocaleString('en-BD')}</strong></div><div><span>Delivered</span><strong>{orders.filter(order=>order.status==='delivered').length}</strong></div></div>
    <p>Unpaid cash-on-delivery orders are not counted as collected sales.</p>
  </main>;
}

export default function ReportsPage(){return <AdminGate><Reports/></AdminGate>;}
