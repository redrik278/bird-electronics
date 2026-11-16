/* bird-v40 localized customer interface */
'use client';
import {useEffect,useMemo,useState} from 'react';
import {Translate} from '@/components/presentation-preferences';
import Link from 'next/link';
import {usePreferences} from '../../components/presentation-preferences';
import {CART_EVENT,readCart,setQuantity,writeCart} from '../../lib/v19/request-cart.mjs';
import './v15-checkout.css';

const words={
  en:{eyebrow:'Bird Electronics · Secure checkout',heading:'Your checkout',intro:'Only the products you selected are shown below. Prices and stock are verified with Bird Electronics before placing your order.',loading:'Verifying your selected items…',available:'Your order',delivery:'Delivery & checkout',name:'Full name',email:'Email',phone:'Bangladesh mobile',address:'Delivery address',region:'Delivery region',dhaka:'Dhaka',outside:'Outside Dhaka',payment:'Payment option',subtotal:'Products subtotal',shipping:'Estimated delivery',total:'Estimated total',place:'Place verified order',processing:'Processing…',choose:'Your cart is empty. Choose a product to continue.',received:'Order received',reference:'Reference',status:'Status',receipt:'Keep your order reference and receipt token safe. Payment must be verified server-side.',qty:'Quantity'},
  bn:{eyebrow:'বার্ড ইলেকট্রনিক্স · নিরাপদ চেকআউট',heading:'আপনার চেকআউট',intro:'শুধু আপনার নির্বাচিত পণ্য এখানে দেখানো হচ্ছে। অর্ডার দেওয়ার আগে দাম ও মজুদ সার্ভারে যাচাই করা হয়।',loading:'আপনার নির্বাচিত পণ্য যাচাই হচ্ছে…',available:'আপনার অর্ডার',delivery:'ডেলিভারি ও চেকআউট',name:'পূর্ণ নাম',email:'ইমেইল',phone:'বাংলাদেশি মোবাইল',address:'ডেলিভারির ঠিকানা',region:'ডেলিভারি এলাকা',dhaka:'ঢাকা',outside:'ঢাকার বাইরে',payment:'পেমেন্ট পদ্ধতি',subtotal:'পণ্যের উপমোট',shipping:'আনুমানিক ডেলিভারি',total:'আনুমানিক মোট',place:'যাচাইকৃত অর্ডার দিন',processing:'প্রক্রিয়াধীন…',choose:'আপনার কার্ট খালি। অর্ডার করতে একটি পণ্য নির্বাচন করুন।',received:'অর্ডার গ্রহণ করা হয়েছে',reference:'রেফারেন্স',status:'অবস্থা',receipt:'আপনার অর্ডার রেফারেন্স ও রসিদ টোকেন সংরক্ষণ করুন। পেমেন্ট সার্ভারের মাধ্যমে যাচাই করা হবে।',qty:'পরিমাণ'}
};

const slugPattern=/^[a-z0-9](?:[a-z0-9-]{0,158}[a-z0-9])?$/;
const legacyIdPattern=/^[a-zA-Z0-9][a-zA-Z0-9-_]{0,199}$/;
const currency=(n,lang)=>Number(n||0).toLocaleString(lang==='bn'?'bn-BD':'en-BD');

function initialSelection(){
  const params=new URLSearchParams(window.location.search);
  const buy=params.get('buy');
  if(buy){
    const slug=buy.trim().toLowerCase();
    return {mode:'buy',items:slugPattern.test(slug)?[{slug,quantity:1}]:[]};
  }
  function modern(){return readCart(window.localStorage).map(item=>({slug:item.slug,quantity:item.quantity}));}
  function legacy(){
    try{
      const raw=JSON.parse(window.localStorage.getItem('bird-cart')||'[]');
      if(!Array.isArray(raw))return [];
      const used=new Set();
      return raw.slice(0,12).flatMap(item=>{
        const legacyId=String(item?.id||'');
        const quantity=Number(item?.quantity);
        if(!legacyIdPattern.test(legacyId)||!Number.isInteger(quantity)||quantity<1||quantity>5||used.has(legacyId))return [];
        used.add(legacyId);
        return [{legacyId,quantity}];
      });
    }catch{return [];}
  }
  if(params.get('source')==='legacy')return {mode:'legacy',items:legacy()};
  if(params.get('source')==='modern')return {mode:'modern',items:modern()};
  const current=modern();
  return current.length?{mode:'modern',items:current}:{mode:'legacy',items:legacy()};
}

export default function BirdVerifiedCheckout(){
  const {language}=usePreferences();
  const lang=language==='bn'?'bn':'en';
  const t=words[lang];
  const [items,setItems]=useState([]);
  const [products,setProducts]=useState([]);
  const [unavailable,setUnavailable]=useState([]);
  const [shipping,setShipping]=useState({dhaka:0,outside:0});
  const [source,setSource]=useState('modern');
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [region,setRegion]=useState('dhaka');
  const [method,setMethod]=useState('cod');
  const [methods,setMethods]=useState([]);
  const [customer,setCustomer]=useState({name:'',email:'',phone:'',address:''});
  const [busy,setBusy]=useState(false);
  const [receipt,setReceipt]=useState(null);
  const [claimRef,setClaimRef]=useState('');
  const [claimLast4,setClaimLast4]=useState('');
  const [claimBusy,setClaimBusy]=useState(false);
  const [claimMsg,setClaimMsg]=useState('');

  useEffect(()=>{
    let active=true;
    fetch('/api/v18/options',{cache:'no-store'}).then(async r=>{
      if(!r.ok)throw new Error('Payment options unavailable');
      return r.json();
    }).then(d=>{
      if(!active)return;
      const list=Array.isArray(d.methods)?d.methods:[];
      setMethods(list);
      const configured=list.filter(x=>x.enabled);
      const suggested=new URLSearchParams(window.location.search).get('method');
      setMethod(configured.some(x=>x.id===suggested)?suggested:configured.some(x=>x.id==='cod')?'cod':configured[0]?.id||'');
    }).catch(()=>active&&setMethods([]));
    return()=>{active=false};
  },[]);

  useEffect(()=>{
    let active=true;
    const chosen=initialSelection();
    setSource(chosen.mode);
    setItems(chosen.items);
    if(!chosen.items.length){setLoading(false);return()=>{active=false};}
    fetch('/api/v24/checkout-selection',{
      method:'POST',cache:'no-store',
      headers:{'Content-Type':'application/json','X-Bird-Checkout':'v15'},
      body:JSON.stringify({items:chosen.items})
    }).then(async r=>{
      const data=await r.json();
      if(!r.ok)throw new Error(data.error||'Could not check selected products');
      return data;
    }).then(data=>{
      if(!active)return;
      setProducts(Array.isArray(data.items)?data.items:[]);
      setUnavailable(Array.isArray(data.unavailable)?data.unavailable:[]);
      setShipping(data.shipping||{dhaka:0,outside:0});
    }).catch(e=>active&&setError(e.message||'Unable to load your cart')).finally(()=>active&&setLoading(false));
    return()=>{active=false};
  },[]);

  const subtotal=useMemo(()=>products.reduce((sum,p)=>sum+p.quantity*p.price_bdt,0),[products]);
  const orderItems=useMemo(()=>products.map(p=>({productId:p.productId,quantity:p.quantity})),[products]);
  const delivery=shipping[region]||0;
  const canOrder=!loading&&!busy&&!receipt&&products.length>0&&unavailable.length===0&&methods.some(x=>x.id===method&&x.enabled);
  const requestMode=!loading&&items.length>0&&unavailable.length>0;
  const canRequest=requestMode&&!busy&&!receipt&&methods.some(x=>x.id===method&&x.enabled);

  function persistSelection(next){
    if(source==='buy')return;
    if(source==='modern'){
      const existing=readCart(window.localStorage);
      const updated=next.reduce((acc,item)=>setQuantity(acc,item.slug,item.quantity),existing);
      const keep=new Set(next.map(item=>item.slug));
      writeCart(window.localStorage,updated.filter(item=>keep.has(item.slug)));
      window.dispatchEvent(new Event(CART_EVENT));
    }else{
      window.localStorage.setItem('bird-cart',JSON.stringify(next.map(item=>({id:item.legacyId,quantity:item.quantity}))));
    }
  }

  async function reloadSelection(next){
    setLoading(true);setError('');setItems(next);
    persistSelection(next);
    if(!next.length){setProducts([]);setUnavailable([]);setLoading(false);return;}
    try{
      const res=await fetch('/api/v24/checkout-selection',{
        method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','X-Bird-Checkout':'v15'},
        body:JSON.stringify({items:next})
      });
      const data=await res.json();
      if(!res.ok)throw new Error(data.error||'Could not verify products');
      setProducts(data.items||[]);setUnavailable(data.unavailable||[]);setShipping(data.shipping||{dhaka:0,outside:0});
    }catch(e){setError(e.message||'Could not update cart');}
    finally{setLoading(false);}
  }
  function changeQuantity(key, quantity){
    if(!Number.isInteger(quantity)||quantity<1||quantity>5)return;
    const next=items.map(item=>(item.slug||item.legacyId)===key?{...item,quantity}:item);
    reloadSelection(next);
  }
  function removeItem(key){reloadSelection(items.filter(item=>(item.slug||item.legacyId)!==key));}
  function update(e){setCustomer({...customer,[e.target.name]:e.target.value});}

  async function placeOrder(e){
    e.preventDefault();setError('');
    if(!canOrder&&!canRequest){setError(t.choose);return;}
    setBusy(true);
    try{
      const res=await fetch(requestMode?'/api/v47/order-requests':'/api/v15/orders',{
        method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':crypto.randomUUID(),'X-Bird-Checkout':'v15'},
        body:JSON.stringify({items:requestMode?items:orderItems,region,method,customer,website:''})
      });
      const data=await res.json();
      if(!res.ok)throw new Error(data.error||'Could not place order');
      setReceipt(data);
      if(data.receiptToken)sessionStorage.setItem('bird-v15-receipt:'+data.orderId,data.receiptToken);
      if(data.gatewayUrl){
        if(!data.gatewayUrl.startsWith('https://sandbox.sslcommerz.com/')&&!data.gatewayUrl.startsWith('https://securepay.sslcommerz.com/'))throw new Error('Payment host rejected');
        window.location.assign(data.gatewayUrl);
      }
      if(source==='modern'){writeCart(window.localStorage,[]);window.dispatchEvent(new Event(CART_EVENT));}
      if(source==='legacy')window.localStorage.removeItem('bird-cart');
    }catch(e){setError(e.message||'Could not place order');}
    finally{setBusy(false);}
  }

  async function submitClaim(e){
    e.preventDefault();if(!receipt?.receiptToken||!receipt?.orderId)return;
    setClaimBusy(true);setClaimMsg('');
    try{
      const res=await fetch('/api/v18/claim',{
        method:'POST',headers:{'Content-Type':'application/json','X-Bird-Checkout':'v15','Authorization':`Bearer ${receipt.receiptToken}`},
        body:JSON.stringify({orderId:receipt.orderId,transactionRef:claimRef,senderLast4:claimLast4})
      });
      const data=await res.json();if(!res.ok)throw new Error(data.error||'Could not submit claim');
      setClaimMsg(language==='bn'?'লেনদেনের নম্বর যাচাইয়ের জন্য জমা হয়েছে। পেমেন্ট এখনো নিশ্চিত নয়।':'Reference submitted for independent review. Payment is NOT yet confirmed.');
      setReceipt(prev=>({...prev,status:'manual_review'}));
    }catch(err){setClaimMsg(err.message||'Could not submit claim');}
    finally{setClaimBusy(false);}
  }

  return <main className="bird-v15-shell"><div className="bird-v15-main">
    <div className="bird-v15-heading"><span>{t.eyebrow}</span><h1>{t.heading}</h1><p>{t.intro}</p></div>
    {loading?<p role="status">{t.loading}</p>:null}
    {error?<p className="bird-v15-error" role="alert">{error}</p>:null}
    {receipt?<section className="bird-v15-success" aria-live="polite">
      <h2>{t.received}</h2><p>{t.reference}: <strong>{receipt.orderId}</strong></p>
      <p>{t.status}: {receipt.status}</p>{receipt.requestOnly?<p><strong>Final selling price and delivery total will be confirmed by Bird Electronics before payment.</strong> Do not transfer bKash or Nagad funds yet. Your order is recorded under the reference above.</p>:<><p>Total: ৳{currency(receipt.total_bdt,lang)}</p><p>{t.receipt}</p></>}
      {receipt.paymentInstructions?<div className="bird-v18-manual">
        <h3><Translate k="Manual payment —"/> {receipt.paymentInstructions.method==='manual_bkash'?'bKash':'Nagad'}</h3>
        <p><Translate k="Pay exactly"/> <strong>৳{currency(receipt.total_bdt,lang)}</strong> to approved business receiver <strong>{receipt.paymentInstructions.receiver}</strong> using a provider-approved business payment feature. Pay only after receiving this order reference. The order reserves stock for 2 hours while awaiting verification.</p>
        <p><strong><Translate k="Never share your PIN or OTP."/></strong> A transaction reference is only a claim; payment requires independent verification.</p>
        {receipt.status!=='manual_review'?<form onSubmit={submitClaim}>
          <label><Translate k={"Provider transaction ID"}/><input value={claimRef} onChange={e=>setClaimRef(e.target.value.toUpperCase())} minLength={6} maxLength={32} required pattern="[A-Za-z0-9]{6,32}" /></label>
          <label><Translate k={"Sender phone last 4 digits (optional)"}/><input value={claimLast4} onChange={e=>setClaimLast4(e.target.value)} maxLength={4} pattern="[0-9]{4}" /></label>
          <button disabled={claimBusy} type="submit">{claimBusy?(language==='bn'?'জমা হচ্ছে…':'Submitting…'):(language==='bn'?'লেনদেনের নম্বর যাচাইয়ের জন্য জমা দিন':'Submit transaction reference for review')}</button>
        </form>:null}{claimMsg?<p role="status">{claimMsg}</p>:null}
      </div>:<p>{receipt.requestOnly?'Order is recorded, awaiting Bird Electronics confirmation. No payment is due now.':receipt.status==='pending_cod'?'Cash on delivery selected. Pay the delivery provider when your order arrives.':'Payment is awaiting independent verification.'}</p>}
    </section>:null}
    {!receipt?<div className="bird-v15-layout">
      <section className="bird-v15-products"><h2>{t.available}</h2>
        {!loading&&!items.length?<div className="bird-v24-empty"><p>{t.choose}</p><Link href="/shop">Continue shopping</Link></div>:null}
        {unavailable.length>0?<div className="bird-v47-pending" role="status" style={{padding:14,border:'1px solid #c8d2d9',borderRadius:10,marginBottom:12}}>
          <strong>Order placement is available for all selected products.</strong>
          <p>These products will be recorded for merchant confirmation before payment. No money is collected now.</p>
          {unavailable.map(item=><p key={item.key}><strong>{item.title||item.key}</strong> — Qty {items.find(i=>(i.slug||i.legacyId)===item.key)?.quantity||1} <button type="button" className="bird-v24-remove" onClick={()=>removeItem(item.key)}><Translate k={"Remove"}/></button></p>)}
        </div>:null}
        {products.map(p=><article className="bird-v15-product" key={p.productId}>
          <div><strong>{p.title}</strong><small>{p.brand} · {p.model}</small><span>৳{currency(p.price_bdt,lang)}</span></div>
          <div className="bird-v24-controls"><label>{t.qty}
            <select value={p.quantity} aria-label={`${t.qty}: ${p.title}`} onChange={e=>changeQuantity(p.key,Number(e.target.value))}>
              {Array.from({length:Math.min(5,p.stock_available)},(_,i)=>i+1).map(q=><option value={q} key={q}>{q}</option>)}
            </select></label>
            <button className="bird-v24-remove" type="button" onClick={()=>removeItem(p.key)}><Translate k={"Remove"}/></button>
          </div>
        </article>)}
        {products.length>0?<p className="bird-v24-back"><Link href={source==='legacy'?'/cart':'/order-review'}>← Edit shopping cart</Link></p>:null}
      </section>
      <section className="bird-v15-card"><h2>{t.delivery}</h2>
        <form onSubmit={placeOrder}>
          <label>{t.name}<input name="name" value={customer.name} required minLength={2} maxLength={120} autoComplete="name" onChange={update}/></label>
          <label>{t.email}<input name="email" type="email" required value={customer.email} autoComplete="email" onChange={update}/></label>
          <label>{t.phone}<input name="phone" required value={customer.phone} autoComplete="tel" onChange={update} placeholder="01XXXXXXXXX"/></label>
          <label>{t.address}<textarea name="address" required minLength={12} maxLength={600} value={customer.address} autoComplete="street-address" onChange={update}/></label>
          <label>{t.region}<select value={region} onChange={e=>setRegion(e.target.value)}><option value="dhaka">{t.dhaka}</option><option value="outside">{t.outside}</option></select></label>
          <label>{t.payment}<select value={method} onChange={e=>setMethod(e.target.value)}>
            {methods.filter(option=>option.enabled).map(option=><option key={option.id} value={option.id}>{option.label}</option>)}
          </select></label>
          <div className="bird-v182-method-grid" role="group" aria-label="Payment methods and activation status">
            {[{id:'cod',label:'Cash on Delivery'},{id:'manual_bkash',label:'bKash — manual verification'},{id:'manual_nagad',label:'Nagad — manual verification'}].map(option=><div className="bird-v182-method-row" data-ready={methods.some(x=>x.id===option.id&&x.enabled)?'true':'false'} key={option.id}><span><Translate k={option.label}/></span><span>{methods.some(x=>x.id===option.id&&x.enabled)?'Available':'Setup required'}</span></div>)}
            <p>Manual bKash/Nagad payments are confirmed only after provider transaction verification. <Link href="/payments"><Translate k={"Payment details"}/></Link></p>
          </div>
          <div className="bird-v15-total"><span>{t.subtotal}</span><strong>৳{currency(subtotal,lang)}</strong></div>
          <div className="bird-v15-total"><span>{t.shipping}</span><strong>৳{currency(delivery,lang)}</strong></div>
          <div className="bird-v15-total bird-v24-grand-total"><span>{requestMode?"Listed subtotal (partial)":t.total}</span><strong>{requestMode?"Final total to confirm":"৳"+currency(subtotal+delivery,lang)}</strong></div>
          <p className="bird-v15-note">{requestMode?'Order is recorded now, with final price and delivery confirmed by Bird Electronics before any payment. bKash/Nagad are only preferences here; do not transfer money yet.':'Final prices, availability and delivery charges are recalculated by the server before an order is created.'}</p>
          <button type="submit" disabled={requestMode?!canRequest:!canOrder}>{busy?t.processing:requestMode?'Place order — confirm total before payment':t.place}</button>
        </form>
      </section>
    </div>:null}
  </div></main>;
}
