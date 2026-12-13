'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';

type Item={slug:string;title:string;brand:string;quantity:number;online_price_bdt:number|null};
export type ManagedOrder={
 id:string;status:string;region:string;preferred_method:string;
 customer_name:string;customer_email:string;customer_phone:string;customer_address:string;
 created_at:string;items:Item[];unit_prices_bdt:number[]|null;
 delivery_bdt:number|null;subtotal_bdt:number|null;total_bdt:number|null;
};
const currency=(n:number)=>'৳'+n.toLocaleString('en-BD');
const labels:Record<string,string>={
 pending_confirmation:'Pending confirmation',confirmed:'Confirmed — awaiting fulfilment',
 processing:'Processing',dispatched:'Dispatched',delivered:'Delivered',cancelled:'Cancelled'
};
const nextStatuses:Record<string,string[]>={
 pending_confirmation:['confirmed','cancelled'],confirmed:['processing','cancelled'],
 processing:['dispatched','cancelled'],dispatched:['delivered']
};
export function OrderRequestManager({order,defaultDelivery}:{order:ManagedOrder;defaultDelivery:number}){
 const router=useRouter();
 const [unitPrices,setUnitPrices]=useState<string[]>(order.items.map((it,i)=>String(order.unit_prices_bdt?.[i]??it.online_price_bdt??'')));
 const [delivery,setDelivery]=useState(String(order.delivery_bdt??defaultDelivery));
 const [targetStatus,setTargetStatus]=useState((nextStatuses[order.status]||[])[0]||'');
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [failed,setFailed]=useState(false);
 const editable=order.status==='pending_confirmation';
 const selections=nextStatuses[order.status]||[];
 const availableTarget=selections.includes(targetStatus)?targetStatus:(selections[0]||'');
 const subtotal=unitPrices.reduce((sum,price,i)=>sum+(Number(price)||0)*order.items[i].quantity,0);
 const total=subtotal+(Number(delivery)||0);
 const missingPrice=unitPrices.some(v=>v.trim()==='');
 const hasStoredQuote=order.unit_prices_bdt?.length===order.items.length && order.total_bdt!=null;
 const mutation=async(payload:object)=>{
  if(busy)return;
  setBusy(true);setMessage('');setFailed(false);
  try{
   const response=await fetch('/api/admin/v48/order-requests/'+encodeURIComponent(order.id),{
    method:'PATCH',credentials:'same-origin',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
   });
   const data=await response.json();
   if(!response.ok||!data.ok)throw Error(data.error||'Could not update order');
   setMessage(data.message||'Saved');
   router.refresh();
  }catch(e){setFailed(true);setMessage(e instanceof Error?e.message:'Could not save changes')}
  finally{setBusy(false)}
 };
 const savePrices=()=>{
  const values=unitPrices.map(x=>Number(x));
  const charge=Number(delivery);
  if(values.some((n,i)=>unitPrices[i].trim()===''||!Number.isSafeInteger(n)||n<1||n>10000000)){
   setFailed(true);setMessage('Enter a valid final BDT unit price for every product.');return;
  }
  if(delivery.trim()===''||!Number.isSafeInteger(charge)||charge<0||charge>100000){
   setFailed(true);setMessage('Enter a valid delivery charge in BDT.');return;
  }
  void mutation({action:'save_prices',unitPricesBdt:values,deliveryBdt:charge});
 };
 return <section style={{border:'1px solid #d5dfe2',borderRadius:12,padding:20,marginBottom:18,background:'white'}}>
  <h2 style={{fontSize:'1.16rem',marginBottom:8}}>Order {order.id.slice(0,8)} — {labels[order.status]||order.status}</h2>
  <p style={{fontSize:13,color:'#4d6772'}}>{new Date(order.created_at).toLocaleString('en-BD',{timeZone:'Asia/Dhaka'})} · {order.region} · Preferred: {order.preferred_method.replaceAll('_',' ')}</p>
  <p><strong>{order.customer_name}</strong> · <a href={'tel:'+order.customer_phone}>{order.customer_phone}</a> · <a href={'mailto:'+order.customer_email}>{order.customer_email}</a></p>
  <p>{order.customer_address}</p>
  <div style={{borderTop:'1px solid #dce4e7',paddingTop:12,marginTop:12}}>
   <h3 style={{fontSize:'1rem',marginBottom:12}}>Final selling prices (BDT)</h3>
   {order.items.map((item,i)=><div key={item.slug+'-'+i} style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',marginBottom:12}}>
    <div style={{flex:'1 1 260px'}}><strong>{item.title}</strong> · Qty {item.quantity}
     {item.online_price_bdt!=null?<span style={{display:'block',fontSize:12,color:'#647885'}}>Online reference: {currency(item.online_price_bdt)}</span>:<span style={{display:'block',fontSize:12,color:'#a02e29'}}>No online price saved — enter the agreed unit price.</span>}</div>
    <label style={{fontSize:13}}>Unit price ৳ <input type="number" min={1} max={10000000} step="1" aria-label={'Final price for '+item.title}
      disabled={!editable||busy} value={unitPrices[i]} onChange={e=>setUnitPrices(old=>old.map((p,n)=>n===i?e.target.value:p))}
      style={{width:132,padding:8,border:'1px solid #b3c5cc',borderRadius:6}}/></label>
   </div>)}
   <label style={{display:'block',margin:'12px 0',fontSize:13}}>Delivery charge ৳ <input type="number" min={0} max={100000} step="1" value={delivery} disabled={!editable||busy}
     onChange={e=>setDelivery(e.target.value)} style={{width:132,padding:8,border:'1px solid #b3c5cc',borderRadius:6}}/></label>
   <p><strong>{hasStoredQuote?'Saved total':missingPrice?'Draft total incomplete':'Draft total'}: {hasStoredQuote?currency(Number(order.total_bdt)):missingPrice?'Add product prices above':currency(total)}</strong></p>
   {editable?<div style={{display:'flex',gap:10,flexWrap:'wrap'}}>
    <button type="button" onClick={savePrices} disabled={busy} style={{padding:'9px 16px',background:'#0c5258',color:'white',borderRadius:6}}>{busy?'Saving…':'Save final prices'}</button>
    <button type="button" onClick={()=>void mutation({action:'set_status',status:'confirmed'})} disabled={busy||!hasStoredQuote}
      style={{padding:'9px 16px',background:'#e9b85a',color:'#17353a',borderRadius:6}} title={hasStoredQuote?'Confirm final price with customer before clicking':'Save the final prices first'}>Confirm order</button>
   </div>:null}
   {selections.length && order.status!=='pending_confirmation'?<div style={{display:'flex',gap:10,marginTop:14,flexWrap:'wrap',alignItems:'center'}}>
    <label>Update status <select disabled={busy} value={availableTarget} onChange={e=>setTargetStatus(e.target.value)} style={{padding:9,marginLeft:8}}>
     {selections.map(s=><option key={s} value={s}>{labels[s]||s}</option>)}
    </select></label>
    <button type="button" disabled={busy||!availableTarget} onClick={()=>void mutation({action:'set_status',status:availableTarget})}
     style={{background:'#0c5258',color:'white',padding:'9px 16px',borderRadius:6}}>Update status</button>
   </div>:null}
   {order.status==='pending_confirmation'?<button type="button" disabled={busy} onClick={()=>{
     if(window.confirm('Cancel this order request?'))void mutation({action:'set_status',status:'cancelled'});
    }} style={{display:'block',marginTop:14,fontSize:13,textDecoration:'underline',color:'#a12929'}}>Cancel request</button>:null}
   <p style={{fontSize:12,color:'#5b6770',marginTop:12}}>This workflow does not send payment requests, reserve stock, or mark bKash, Nagad or COD as paid. Contact the customer to confirm the total.</p>
   {message?<p role="status" style={{marginTop:8,color:failed?'#a12d28':'#0e6851',fontWeight:600}}>{message}</p>:null}
  </div>
 </section>;
}
