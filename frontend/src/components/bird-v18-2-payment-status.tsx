/* bird-v40 localized customer interface */
'use client';
import {useEffect, useState} from 'react';
import {Translate} from './presentation-preferences';
import Link from 'next/link';

type Method = {id:string;label:string;enabled:boolean};
const optionDetails = [
  {id:'cod', label:'Cash on Delivery', description:'Pay upon delivery once real products, delivery fees and order processing are configured.'},
  {id:'manual_bkash', label:'bKash — manual verification', description:'Use an approved business receiving account. Transaction claims must be verified by Bird Electronics.'},
  {id:'manual_nagad', label:'Nagad — manual verification', description:'Use an approved business receiving account. Transaction claims must be verified by Bird Electronics.'}
];

export default function BirdPaymentStatus() {
  const [methods, setMethods] = useState<Method[]>([]);
  const [checked, setChecked] = useState(false);
  const [unreachable, setUnreachable] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    fetch('/api/v18/options', {cache:'no-store',signal:abort.signal})
      .then(async res => {if (!res.ok) throw new Error('Unavailable'); return res.json();})
      .then(json => {setMethods(Array.isArray(json.methods)?json.methods:[]);setChecked(true);})
      .catch(error => {if (error.name!=='AbortError'){setChecked(true);setUnreachable(true);}});
    return () => abort.abort();
  }, []);
  const enabledCount = methods.filter(method => method.enabled).length;
  return <div className="bird-v182-payments-shell">
    <header className="bird-v182-payment-hero">
      <p className="bird-v182-eyebrow"><Translate k={"Bird Electronics · Payment Information"}/></p>
      <h1><Translate k={"How you can pay"}/></h1>
      <p><Translate k={"We support these payment workflows for verified orders. A method becomes selectable only after our store completes the necessary configuration and approval."}/></p>
    </header>
    <section aria-label="Payment methods" className="bird-v182-payment-grid">
      {optionDetails.map(option => {
        const active = !!methods.find(method => method.id===option.id && method.enabled);
        return <article className="bird-v182-payment-card" key={option.id}>
          <span className="bird-v182-payment-state" data-active={active}><Translate k={!checked?'Checking setup…':active?'Configured for checkout':'Not yet enabled'}/></span>
          <h2><Translate k={option.label}/></h2><p><Translate k={option.description}/></p>
        </article>;
      })}
    </section>
    <section className="bird-v182-payment-notice" aria-live="polite">
      {unreachable ? <p><Translate k={"Current payment settings could not be checked. No method can be confirmed as active."}/></p> :
        checked && enabledCount===0 ? <p><Translate k={"Payments are not activated yet. Database, approved inventory, shipping fees and receiving-account settings must be completed first."}/></p> :
        checked ? <p>{enabledCount} <Translate k={enabledCount===1?'payment method is':'payment methods are'}/> <Translate k="configured for verified checkout. Product and stock availability are confirmed separately."/></p> :
        <p><Translate k={"Checking the store's payment configuration…"}/></p>}
      <p><Translate k={"SSLCOMMERZ and online card processing are deferred. Never transfer money using an unverified account or before receiving a valid order reference."}/></p>
    </section>
    <div className="bird-v182-payment-links"><Link href="/v15-checkout"><Translate k={"View verified checkout"}/></Link><Link href="/shop"><Translate k={"Browse appliances"}/></Link></div>
  </div>;
}
