'use client';
import Link from 'next/link';
import {FormEvent,useEffect,useState} from 'react';
import '@/components/admin/control-center.css';
import {AdminGate} from '@/components/admin/admin-gate';
import {apiFetch} from '@/lib/api-client';

type Payment={id:string;payment_method:string;payment_status:string;status:string;total_bdt:number};

function Payments(){
  const [rows,setRows]=useState<Payment[]>([]);
  const [notice,setNotice]=useState('');
  function load(){
    return apiFetch('/api/admin/payments').then(response=>response.json()).then(body=>setRows(body.payments||[]));
  }
  useEffect(()=>{
    let active=true;
    apiFetch('/api/admin/payments').then(response=>response.json()).then(body=>{if(active)setRows(body.payments||[]);}).catch(()=>{if(active)setNotice('Payments are unavailable.');});
    return()=>{active=false;};
  },[]);
  async function collect(event:FormEvent<HTMLFormElement>,row:Payment){
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const response=await apiFetch('/api/admin/payments/'+row.id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'collect_cod',amount:Number(data.get('amount')),courierReference:String(data.get('reference')||'')})});
    const body=await response.json();
    setNotice(response.ok?'Collection recorded.':body.error||'Collection was rejected.');
    if(response.ok)await load();
  }
  return <main className="container inner-page be34-page"><Link href="/admin">← Admin dashboard</Link><h1>Payments</h1>
    <p className="page-intro">Cash on delivery can be marked paid only after the order is delivered, and the amount must match the order total. Card payments are updated by the SSLCOMMERZ notification, not from this screen.</p>
    {notice&&<p role="status">{notice}</p>}
    <div className="be34-table-scroll"><table><thead><tr><th>Order</th><th>Method</th><th>Payment</th><th>Fulfillment</th><th>Total</th><th>Collection</th></tr></thead><tbody>
      {rows.map(row=><tr key={row.id}><td><Link href={'/admin/orders/'+row.id}>{row.id.slice(0,8).toUpperCase()}</Link></td><td>{row.payment_method}</td><td>{row.payment_status}</td><td>{row.status}</td><td>৳{Number(row.total_bdt).toLocaleString('en-BD')}</td><td>{row.payment_method==='cod'&&row.status==='delivered'&&row.payment_status!=='paid'&&<form onSubmit={event=>collect(event,row)}><input name="reference" required placeholder="Courier reference" maxLength={80}/><input name="amount" type="number" required defaultValue={row.total_bdt}/><button type="submit">Record collection</button></form>}</td></tr>)}
    </tbody></table></div>
  </main>;
}

export default function PaymentsPage(){return <AdminGate><Payments/></AdminGate>;}
