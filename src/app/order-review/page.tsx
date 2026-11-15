/* bird-v40 localized customer interface */
"use client";

import { useEffect, useState } from 'react';
import {Translate} from '@/components/presentation-preferences';
import {usePreferences} from '@/components/presentation-preferences';
import Link from 'next/link';
import { CART_EVENT, readCart, setQuantity, whatsappText, writeCart, type RequestCartItem } from '../../lib/v19/request-cart.mjs';
import './request-cart.css';

type PaymentMethod = { id: string; label: string; enabled: boolean };
const KNOWN_METHODS: Array<{id: string; name: string; detail: string}> = [
  {id:'cod', name:'Cash on Delivery', detail:'Pay on delivery after a verified order is accepted.'},
  {id:'manual_bkash', name:'bKash (manual confirmation)', detail:'Use only an approved business receiving account after an order is issued.'},
  {id:'manual_nagad', name:'Nagad (manual confirmation)', detail:'Use only an approved business receiving account after an order is issued.'}
];
const CONTACTS = [
  {number:'01909-361422', link:'8801909361422'},
  {number:'01409-844306', link:'8801409844306'}
];

export default function BirdOrderReview() {
  const {t}=usePreferences();
  const [items, setItems] = useState<RequestCartItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [step, setStep] = useState<'cart' | 'payment'>('cart');
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [methodsLoaded, setMethodsLoaded] = useState(false);
  const [methodsError, setMethodsError] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    // Never read browser storage or URL query during the SSR hydration render.
    const frame = window.requestAnimationFrame(() => {
      setItems(readCart(window.localStorage));
      setStep(new URLSearchParams(window.location.search).get('step') === 'payment' ? 'payment' : 'cart');
      setLoaded(true);
    });
    const controller = new AbortController();
    fetch('/api/v18/options', {cache:'no-store', signal:controller.signal})
      .then(async response => {if (!response.ok) throw new Error('Unavailable'); return response.json();})
      .then(data => {
        const safe: PaymentMethod[] = Array.isArray(data.methods)
          ? data.methods.filter((m: unknown): m is PaymentMethod => {
              if (!m || typeof m !== 'object') return false;
              const row = m as Record<string, unknown>;
              return typeof row.id === 'string' && typeof row.label === 'string' && typeof row.enabled === 'boolean';
            }) : [];
        setMethods(safe);
        setMethodsLoaded(true);
      })
      .catch(error => {
        if (error.name !== 'AbortError') {setMethodsLoaded(true);setMethodsError(true);}
      });
    return () => {window.cancelAnimationFrame(frame);controller.abort();};
  }, []);

  const change = (slug: string, quantity: number) => {
    try {
      const next = setQuantity(items, slug, quantity);
      writeCart(localStorage, next);
      setItems(next);
      window.dispatchEvent(new Event(CART_EVENT));
      setMessage('');
    } catch {setMessage(t('Unable to update cart. Check browser storage.'));}
  };
  const approved = methods.find(method => method.id === selectedMethod && method.enabled);
  const anyEnabled = methods.some(method => method.enabled);
  const text = items.length ? whatsappText(items) + (selectedMethod ? `\nPreferred payment method (NOT an instruction to pay): ${KNOWN_METHODS.find(m=>m.id===selectedMethod)?.name || ''}` : '') : '';

  return <main className="bird-v19-review">
    <div className="bird-v19-review-inner">
      <p className="bird-v19-kicker"><Translate k={"Bird Electronics · Shopping cart"}/></p>
      <h1>{step === 'payment' ? t('Choose a payment method') : t('Review your shopping cart')}</h1>
      <p className="bird-v19-intro">Your selected items are listed below. Final prices, stock and delivery fees are verified securely before the order is placed.</p>
      {!loaded ? <p role="status"><Translate k={"Loading selected products…"}/></p> : items.length === 0 ?
        <section className="bird-v19-empty"><h2><Translate k={"Your cart is empty"}/></h2><p><Translate k={"Open a product and select Add to Cart or Order Now."}/></p><Link href="/shop"><Translate k={"Explore appliances"}/></Link></section> : <>
          <section className="bird-v19-review-list" aria-label="Selected products">
            <h2><Translate k={"Items in your cart"}/></h2>
            {items.map(item => <article key={item.slug} className="bird-v19-review-item">
              <div><Link href={`/product/${item.slug}`}>{item.title}</Link><p>Final price and stock checked at checkout</p></div>
              <div className="bird-v19-review-stepper"><label htmlFor={`bird-v19-${item.slug}`}><Translate k={"Qty"}/></label><select id={`bird-v19-${item.slug}`} value={item.quantity} onChange={e => change(item.slug, Number(e.target.value))}>{[1,2,3,4,5].map(q => <option key={q} value={q}>{q}</option>)}</select><button type="button" onClick={() => change(item.slug, 0)} aria-label={`Remove ${item.title}`}><Translate k={"Remove"}/></button></div>
            </article>)}
          </section>
          {step === 'cart' ? <div className="bird-v191-continue"><button type="button" onClick={() => {setStep('payment'); window.history.replaceState(null, '', '/order-review?step=payment');}}><Translate k={"Continue to payment options"}/></button></div> : null}
          {step === 'payment' ? <section className="bird-v191-payment" aria-label="Payment method selection">
            <div className="bird-v191-step-label"><Translate k={"STEP 2 · PAYMENT OPTIONS"}/></div>
            <h2><Translate k={"How would you like to pay?"}/></h2>
            {!methodsLoaded ? <p role="status"><Translate k={"Checking available methods…"}/></p> : null}
            {methodsError ? <p role="alert"><Translate k={"Payment status cannot be verified right now. No method can be accepted."}/></p> : null}
            <div className="bird-v191-payment-methods">
              {KNOWN_METHODS.map(option => {
                const method = methods.find(m=>m.id===option.id);
                const active = !!(method && method.enabled) && !methodsError;
                return <label className="bird-v191-payment-choice" data-active={active} key={option.id}>
                  <input type="radio" name="bird-v191-payment" checked={selectedMethod===option.id} onChange={() => setSelectedMethod(option.id)} disabled={!active} />
                  <span><strong>{t(option.name)}</strong><small>{t(option.detail)}</small></span>
                  <span className="bird-v191-payment-state">{t(!methodsLoaded?'Checking…':active?'Configured':'Setup required')}</span>
                </label>;
              })}
            </div>
            <p className="bird-v191-payment-warning"><strong>Pay only after receiving a valid order reference.</strong> The store confirms price, stock and delivery charges at checkout. Manual wallet payments are verified independently.</p>
            {approved ? <p role="status">{approved.label} is available. Continue to checkout with only the items in your cart.</p> : null}
            {anyEnabled ? <Link className="bird-v191-secure-link" href={`/v15-checkout?source=modern&method=${encodeURIComponent(approved?.id||'cod')}`}>Continue to secure checkout</Link> : <p className="bird-v191-activation"><Translate k={"COD, bKash and Nagad are displayed, but payment collection is not enabled yet. PostgreSQL, approved inventory, shipping fees and receiving accounts are needed."}/></p>}
          </section> : null}
          <section className="bird-v19-review-contact">
            <h2><Translate k={"Contact the store about these products"}/></h2>
            <p>Need help with your selected products? Contact our team before placing an order. <strong>No payment is submitted through these contact links.</strong></p>
            <div className="bird-v19-review-contact-links">
              {CONTACTS.map(contact => <a key={contact.link} href={`https://wa.me/${contact.link}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">Ask Bird Electronics: {contact.number}</a>)}
            </div>
            <p><Translate k={"Never share a payment PIN, password or OTP."}/></p>
          </section>
        </>}
      {message ? <p role="alert" className="bird-v19-message">{message}</p> : null}
      <p className="bird-v19-verified-link">Ready to order? <Link href="/v15-checkout?source=modern">Secure checkout</Link>. <Link href="/payments"><Translate k={"Payment setup details"}/></Link>.</p>
    </div>
  </main>;
}
