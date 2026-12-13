'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import '@/components/admin/control-center.css';
import {AdminGate} from '@/components/admin/admin-gate';
import {apiFetch} from '@/lib/api-client';

const next:Record<string,string[]>={
  pending:['processing','cancelled'],
  pending_payment:['cancelled'],
  paid:['processing'],
  processing:['shipped','cancelled'],
  shipped:['delivered'],
};

type Order={id:string;shipping_name:string;total_bdt:number;payment_method:string;payment_status:string;status:string;created_at:string};

function Orders(){
  const [orders,setOrders]=useState<Order[]>([]);
  const [notice,setNotice]=useState('');
  function load(){
    return apiFetch('/api/admin/orders').then(response=>response.json().then(body=>({ok:response.ok,body})));
  }
  useEffect(()=>{
    let active=true;
    load().then(result=>{
      if(!active)return;
      if(!result.ok)setNotice(result.body.error||'Orders unavailable');
      else setOrders(result.body.orders||[]);
    }).catch(()=>{if(active)setNotice('Orders unavailable.');});
    return()=>{active=false;};
  },[]);
  async function move(order:Order,status:string){
    setNotice('');
    const response=await apiFetch('/api/admin/orders/'+order.id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status})});
    const body=await response.json();
    if(!response.ok){setNotice(body.error||'That status change was rejected.');return;}
    setNotice('Order updated.');
    await load();
  }
  return <main className="container inner-page be34-page"><Link href="/admin">← Admin dashboard</Link><h1>Orders</h1><p className="page-intro">Fulfillment follows the API status rules. Cancelling a paid card order is refused until a refund is recorded.</p>
    {notice&&<p role="status">{notice}</p>}
    <div className="be34-table-scroll"><table><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead><tbody>
      {orders.map(order=><tr key={order.id}><td><Link href={'/admin/orders/'+order.id}>{order.id.slice(0,8).toUpperCase()}</Link></td><td>{order.shipping_name}</td><td>৳{Number(order.total_bdt).toLocaleString('en-BD')}</td><td>{order.payment_method}<br/>{order.payment_status}</td><td>{order.status}{(next[order.status]||[]).map(status=><button key={status} type="button" className="be34-small-button" onClick={()=>move(order,status)}>Mark {status}</button>)}</td></tr>)}
    </tbody></table></div>
  </main>;
}

export default function OrdersPage(){return <AdminGate><Orders/></AdminGate>;}
