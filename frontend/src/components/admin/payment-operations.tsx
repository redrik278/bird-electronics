'use client';
import {useState,type FormEvent} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import styles from './payment-operations.module.css';
export type ManualClaim={id:string;customer_name:string;customer_email:string;total_bdt:number;payment_method:string;payment_status:string;order_status:string;created_at:string;claim_id:string;claim_status:string;transaction_ref:string;sender_last4:string|null;claim_created_at:string;receiver_number:string};
export type CodDue={id:string;customer_name:string;customer_email:string;total_bdt:number;payment_method:string;status:string;payment_status:string;created_at:string};
export type SslRecord={id:string;created_at:string;customer_name:string;total_bdt:number;status:string;payment_status:string;events:number};
const taka=(v:number)=>'৳'+Number(v).toLocaleString('en-BD');
const short=(id:string)=>id.slice(0,8).toUpperCase();
export function PaymentOperations({claims,cod,ssl}:{claims:ManualClaim[];cod:CodDue[];ssl:SslRecord[]}){
 const router=useRouter();const [selected,setSelected]=useState('');const [action,setAction]=useState<'verify_manual'|'reject_manual'|'verify_cod'>('verify_manual');
 const [ref,setRef]=useState('');const [amount,setAmount]=useState('');const [evidence,setEvidence]=useState('');const [reason,setReason]=useState('not_found');const [checked,setChecked]=useState(false);
 const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [message,setMessage]=useState('');
 function select(id:string,a:typeof action){setSelected(id);setAction(a);setRef('');setAmount('');setEvidence('');setReason('not_found');setChecked(false);setError('');setMessage('');}
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!selected||busy)return;
  if(!window.confirm(`Confirm you independently checked the ${action==='verify_cod'?'courier':'payment provider'} record for order ${short(selected)}? This change is audited.`))return;
  setBusy(true);setError('');setMessage('');
  const body={action,confirm:true,evidence,providerChecked:action==='verify_manual'&&checked,courierChecked:action==='verify_cod'&&checked,
    ledgerReference:ref,courierReference:ref,ledgerAmount:Number(amount),reason};
  try{const response=await fetch('/api/admin/v37/payments/'+encodeURIComponent(selected),{method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const result=await response.json();if(!response.ok)throw new Error(result.error||'Payment review could not be completed');
    setSelected('');setMessage('Saved with an audit trail. Reloading current records…');router.refresh();
  }catch(e){setError(e instanceof Error?e.message:'Payment review failed');}finally{setBusy(false);}
 }
 const form=selected&&<form className={styles.form} onSubmit={submit}>
  <div className={styles.formHead}><strong>{action==='verify_manual'?'Verify manual payment':action==='reject_manual'?'Reject payment claim':'Record collected COD'}</strong><button type="button" onClick={()=>setSelected('')}>Close</button></div>
  <p>{action==='verify_manual'?'First independently check the real bKash/Nagad merchant ledger and its receiving account. Enter the reference and exact amount from that ledger, not just the customer message.':action==='verify_cod'?'Only record cash after courier delivery and actual remittance. This does not charge the customer.':'Only reject after checking the actual payment provider record. Rejection cancels the order and returns the reserved stock once.'}</p>
  {action!=='reject_manual'&&<div className={styles.grid}><label>{action==='verify_cod'?'Courier remittance reference':'Provider-ledger transaction reference'}<input required value={ref} onChange={e=>setRef(e.target.value)} placeholder={action==='verify_cod'?'Courier receipt ID':'Reference from provider ledger'}/></label><label>Exact collected amount (BDT)<input type="number" required min="1" step="1" value={amount} onChange={e=>setAmount(e.target.value)}/></label></div>}
  {action==='reject_manual'&&<label>Rejection reason<select value={reason} onChange={e=>setReason(e.target.value)}><option value="not_found">Not found in provider ledger</option><option value="wrong_amount">Wrong amount</option><option value="duplicate">Duplicate transaction</option><option value="invalid">Invalid reference</option><option value="other">Other verified reason</option></select></label>}
  <label>Ledger-check evidence / operator note (12–240 characters)<textarea required minLength={12} maxLength={240} rows={3} value={evidence} onChange={e=>setEvidence(e.target.value)} placeholder="Example: Checked merchant portal on [date/time], receiver and amount matched. Never enter passwords or secrets."/></label>
  {action!=='reject_manual'&&<label className={styles.check}><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/> I independently checked the actual {action==='verify_cod'?'courier remittance':'provider ledger and receiving account'}.</label>}
  <button className={styles.primary} type="submit" disabled={busy||(action!=='reject_manual'&&!checked)}>{busy?'Recording…':action==='verify_manual'?'Record independently verified payment':action==='verify_cod'?'Record confirmed COD collection':'Reject claim and release reserved stock'}</button>
 </form>;
 return <div className={styles.root}>
  {error&&<p role="alert" className={styles.error}>{error}</p>}{message&&<p role="status" className={styles.success}>{message}</p>}
  <section className={styles.section}><header><h2>Manual bKash / Nagad claims</h2><span>{claims.length} pending</span></header>
   <p>Claims are not payments. This queue never verifies funds automatically.</p>
   <div className={styles.scroll}><table><thead><tr><th>Order</th><th>Method / receiver</th><th>Customer claim</th><th>Order total</th><th>Actions</th></tr></thead><tbody>{claims.map(c=><tr key={c.id}><td><Link href={'/admin/orders/'+c.id}>{short(c.id)}</Link><small>{c.customer_name}</small></td><td>{c.payment_method==='manual_bkash'?'bKash':'Nagad'}<small>{c.receiver_number}</small></td><td><code>{c.transaction_ref}</code><small>Sender last four: {c.sender_last4||'not supplied'}</small></td><td>{taka(c.total_bdt)}</td><td><button onClick={()=>select(c.id,'verify_manual')}>Verify after ledger check</button><button className={styles.danger} onClick={()=>select(c.id,'reject_manual')}>Reject claim</button></td></tr>)}</tbody></table></div>
   {!claims.length&&<p className={styles.empty}>No manual claims awaiting review.</p>}
  </section>
  {selected&&action!=='verify_cod'&&form}
  <section className={styles.section}><header><h2>COD collections awaiting remittance</h2><span>{cod.length} outstanding</span></header><p>A delivered COD order is not automatically recorded as paid. Record a collection only after the courier remits the correct amount.</p>
   <div className={styles.scroll}><table><thead><tr><th>Order</th><th>Customer</th><th>Collection due</th><th>Action</th></tr></thead><tbody>{cod.map(c=><tr key={c.id}><td><Link href={'/admin/orders/'+c.id}>{short(c.id)}</Link></td><td>{c.customer_name}</td><td>{taka(c.total_bdt)}</td><td><button onClick={()=>select(c.id,'verify_cod')}>Record courier collection</button></td></tr>)}</tbody></table></div>{!cod.length&&<p className={styles.empty}>No delivered COD collections are outstanding.</p>}</section>
  {selected&&action==='verify_cod'&&form}
  <section className={styles.section}><header><h2>SSLCommerz notifications</h2><span>Read-only provider status</span></header><p>Only server-to-server validated gateway notifications update card payment status. The browser return page cannot do this. Live gateway settlement and refunds are not tested here.</p>
   <div className={styles.scroll}><table><thead><tr><th>Order</th><th>Customer</th><th>Amount</th><th>Order status</th><th>Payment</th><th>Validated events</th></tr></thead><tbody>{ssl.map(c=><tr key={c.id}><td><Link href={'/admin/orders/'+c.id}>{short(c.id)}</Link></td><td>{c.customer_name}</td><td>{taka(c.total_bdt)}</td><td>{c.status}</td><td>{c.payment_status}</td><td>{c.events}</td></tr>)}</tbody></table></div>{!ssl.length&&<p className={styles.empty}>No SSLCommerz orders recorded.</p>}</section>
 </div>;
}
