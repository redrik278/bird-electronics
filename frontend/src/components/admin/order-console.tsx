'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
export type Order={id:string;customer_name:string;customer_email:string;customer_phone:string;region:string;status:string;payment_method:string;payment_status:string;total_bdt:number;created_at:string;claim_status:string|null;transaction_ref:string|null;item_summary:string};
function nextStatus(o:Order){if(o.status==='pending_cod'&&o.payment_method==='cod')return 'confirmed';if(o.payment_method.startsWith('manual_')&&o.payment_status!=='paid')return null;if(o.status==='confirmed')return 'shipped';if(o.status==='shipped')return 'delivered';return null;}
export function OrderConsole({initial}:{initial:Order[]}){
 const router=useRouter();const [orders,setOrders]=useState(initial),[busy,setBusy]=useState<string|null>(null),[message,setMessage]=useState(''),[error,setError]=useState(''),[filter,setFilter]=useState('all');
 const filtered=orders.filter(o=>filter==='all'||(filter==='attention'&&['pending_cod','awaiting_payment','manual_review'].includes(o.status))||o.status===filter);
 async function progress(o:Order){const target=nextStatus(o);if(!target)return;
  if(!window.confirm(`Confirm order ${o.id.slice(0,8)} has actually reached the status “${target}”? This is recorded in an audit trail.`))return;
  setBusy(o.id);setError('');setMessage('');
  try{const res=await fetch('/api/admin/v34/orders/'+encodeURIComponent(o.id),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:target,confirm:true})});const body=await res.json();
    if(!res.ok)throw new Error(body.error||'Update rejected');setOrders(xs=>xs.map(x=>x.id===o.id?{...x,status:target}:x));setMessage('Order fulfillment status updated.');router.refresh();}
  catch(e){setError(e instanceof Error?e.message:'Update failed');}finally{setBusy(null);}}
 return <div className="be34-orders"><div className="be34-filter"><label>Show orders <select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All</option><option value="attention">Need attention</option><option value="pending_cod">COD pending</option><option value="awaiting_payment">Awaiting payment</option><option value="confirmed">Confirmed</option><option value="shipped">Shipped</option><option value="delivered">Delivered</option></select></label><span>{filtered.length} of {orders.length} recent orders</span></div>
  {error&&<p className="be34-alert" role="alert">{error}</p>}{message&&<p className="be34-success" role="status">{message}</p>}
  <div className="be34-table-scroll"><table><thead><tr><th>Order / placed</th><th>Customer</th><th>Products</th><th>Amount</th><th>Payment</th><th>Fulfillment</th></tr></thead><tbody>{filtered.map(o=><tr key={o.id}><td><Link href={'/admin/orders/'+o.id}><strong>{o.id.slice(0,8).toUpperCase()} · Details →</strong></Link><small>{new Date(o.created_at).toLocaleString('en-BD')}</small></td><td>{o.customer_name}<small>{o.customer_email}<br/>{o.customer_phone}</small></td><td><span className="be34-item-summary">{o.item_summary}</span></td><td>৳{Number(o.total_bdt).toLocaleString('en-BD')}<small>{o.region}</small></td><td>{o.payment_method}<small>{o.payment_status}{o.claim_status?` · claim ${o.claim_status}`:''}</small></td><td><strong>{o.status}</strong>{nextStatus(o)&&<button type="button" className="be34-small-button" disabled={busy===o.id} onClick={()=>progress(o)}>{busy===o.id?'Updating...':`Mark ${nextStatus(o)}`}</button>}</td></tr>)}</tbody></table>{filtered.length===0&&<p className="be34-empty">No matching orders yet.</p>}</div>
 </div>;
}
