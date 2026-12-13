'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {useParams} from 'next/navigation';
import '@/components/admin/control-center.css';
import {AdminGate} from '@/components/admin/admin-gate';
import {apiFetch} from '@/lib/api-client';

type Order={id:string;shipping_name:string;total_bdt:number;payment_method:string;payment_status:string;status:string;created_at:string};

function OrderDetail(){
  const params=useParams<{id:string}>();
  const [order,setOrder]=useState<Order|null>(null);
  const [missing,setMissing]=useState(false);
  useEffect(()=>{
    apiFetch('/api/admin/orders').then(response=>response.json()).then(body=>{
      const found=(body.orders||[]).find((row:Order)=>row.id===params.id)||null;
      setOrder(found);
      setMissing(!found);
    }).catch(()=>setMissing(true));
  },[params.id]);
  if(missing)return <main className="container inner-page"><p>That order is not in the recent admin list.</p><Link href="/admin/orders">← Orders</Link></main>;
  if(!order)return <main className="container inner-page"><p>Loading order…</p></main>;
  return <main className="container inner-page be34-page"><Link href="/admin/orders">← Orders</Link><h1>Order {order.id.slice(0,8).toUpperCase()}</h1>
    <p>{order.shipping_name}</p>
    <p>Status: {order.status}<br/>Payment: {order.payment_method} · {order.payment_status}<br/>Total: ৳{Number(order.total_bdt).toLocaleString('en-BD')}</p>
    <p>Placed {new Date(order.created_at).toLocaleString('en-BD')}</p>
  </main>;
}

export default function OrderPage(){return <AdminGate><OrderDetail/></AdminGate>;}
