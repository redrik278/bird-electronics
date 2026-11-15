/* bird-v40 localized customer interface */
"use client";

// Product-detail actions only. Avoid observing/scanning the whole site on every click.
import Link from 'next/link';
import {Translate} from './presentation-preferences';
import {usePathname, useRouter} from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {usePreferences} from './presentation-preferences';
import {
  CART_EVENT, addItem, countItems, readCart, writeCart,
  type RequestCartItem
} from '../lib/v19/request-cart.mjs';

type DetailSlot = { host: HTMLElement; slug: string; title: string };
const PRODUCT_ROUTE = /^\/product\/([a-z0-9][a-z0-9-]{0,158})\/?$/i;

function ProductButtons({ item, onChange }: { item: RequestCartItem; onChange: () => void }) {
  const {t}=usePreferences();
  const [notice, setNotice] = useState('');
  const router = useRouter();
  const choose = (now: boolean) => {
    try {
      if (now) {
        // Client-side navigation keeps the layout mounted and responds immediately.
        setNotice('Opening checkout…');
        router.push('/v15-checkout?buy=' + encodeURIComponent(item.slug));
        return;
      }
      const updated = addItem(readCart(window.localStorage), item);
      writeCart(window.localStorage, updated);
      window.dispatchEvent(new Event(CART_EVENT));
      onChange();
      setNotice(t('Added to cart. Review your items when ready.'));
    } catch {
      setNotice(t('Could not save this selection. Check your browser storage.'));
    }
  };
  return <section className="bird-v19-actions bird-v191-detail-only" data-bird-v19-controls="true" aria-label="Product shopping actions">
    <div className="bird-v19-action-buttons">
      <button className="bird-v19-add" type="button" onClick={() => choose(false)}><Translate k={"Add to Cart"}/></button>
      <button className="bird-v19-buy" type="button" onClick={() => choose(true)}><Translate k={"Order Now"}/></button>
    </div>
    <p className="bird-v191-truth">Final price and stock are checked securely when you place the order.</p>
    {notice ? <p role="status" className="bird-v19-feedback">{notice}</p> : null}
  </section>;
}

export default function BirdProductActions() {
  const pathname = usePathname();
  const [slot, setSlot] = useState<DetailSlot | null>(null);
  const [count, setCount] = useState(0);
  const refreshCount = useCallback(() => {
    try { setCount(countItems(readCart(window.localStorage))); }
    catch { setCount(0); }
  }, []);

  // Cart counter: no DOM queries needed, only on actual cart changes.
  useEffect(() => {
    const frame = window.requestAnimationFrame(refreshCount);
    window.addEventListener('storage', refreshCount);
    window.addEventListener(CART_EVENT, refreshCount);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('storage', refreshCount);
      window.removeEventListener(CART_EVENT, refreshCount);
    };
  }, [refreshCount]);

  useEffect(() => {
    const match = pathname?.match(PRODUCT_ROUTE);
    if (!match) {
      setSlot(null);
      return;
    }
    const slug = match[1].toLowerCase();
    let frame: number | undefined;
    let activeHost: HTMLElement | null = null;
    let hiddenAction: HTMLElement | null = null;
    let oldTabIndex: string | null = null;
    let oldAria: string | null = null;

    const reset = () => {
      if (hiddenAction) {
        hiddenAction.classList.remove('bird-v191-hidden-request');
        if (oldTabIndex === null) hiddenAction.removeAttribute('tabindex');
        else hiddenAction.setAttribute('tabindex', oldTabIndex);
        if (oldAria === null) hiddenAction.removeAttribute('aria-hidden');
        else hiddenAction.setAttribute('aria-hidden', oldAria);
        hiddenAction = null;
      }
      if (activeHost) { activeHost.remove(); activeHost = null; }
    };
    const scan = () => {
      const main = document.querySelector('main#main-content') || document.querySelector('main');
      const h1 = main?.querySelector('h1');
      if (!main || !h1) return;
      const title = (h1.textContent || slug.replace(/-/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 150);
      if (!title) return;
      if (activeHost?.isConnected && activeHost.dataset.birdProductSlug === slug) {
        setSlot(old => old?.host === activeHost && old.title === title ? old : {host: activeHost!, slug, title});
        return;
      }
      reset();
      const request = [...main.querySelectorAll<HTMLElement>('a,button')]
        .find(el => /^(?:request availability|পণ্যের স্টক জানতে চান)$/i.test((el.textContent || '').trim()));
      const host = document.createElement('div');
      host.className = 'bird-v19-portal-host bird-v191-detail-host';
      host.setAttribute('data-bird-v19-portal', 'true');
      host.dataset.birdProductSlug = slug;
      if (request) {
        hiddenAction = request;
        oldTabIndex = request.getAttribute('tabindex');
        oldAria = request.getAttribute('aria-hidden');
        request.classList.add('bird-v191-hidden-request');
        request.setAttribute('aria-hidden', 'true');
        request.setAttribute('tabindex', '-1');
        const wrapper = request.parentElement;
        if (wrapper && !['A', 'BUTTON'].includes(wrapper.tagName) && wrapper.querySelectorAll('a,button').length < 3) {
          wrapper.insertAdjacentElement('afterend', host);
        } else request.insertAdjacentElement('afterend', host);
      } else h1.insertAdjacentElement('afterend', host);
      activeHost = host;
      setSlot({host, slug, title});
    };
    const schedule = () => {
      if (frame !== undefined) return;
      frame = window.requestAnimationFrame(() => { frame = undefined; scan(); });
    };
    // Only observe the product-detail route, never the homepage/catalog or entire body.
    const main = document.querySelector('main#main-content') || document.querySelector('main');
    const observer = main ? new MutationObserver(changes => {
      if (changes.some(change => !(change.target instanceof Element && change.target.closest('[data-bird-v19-portal]')))) schedule();
    }) : null;
    if (main && observer) observer.observe(main, {childList:true,subtree:true});
    schedule();
    return () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      observer?.disconnect();
      reset();
    };
  }, [pathname]);

  return <>
    {slot?.host.isConnected ? createPortal(<ProductButtons key={slot.slug} item={{slug:slot.slug,title:slot.title,quantity:1}} onChange={refreshCount}/>,slot.host) : null}
    {count > 0 ? <Link className="bird-v19-cart-dock" href="/order-review" aria-label={`Review shopping cart with ${count} items`}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 002 1.61h9.72a2 2 0 002-1.61L23 6H6"/></svg>
      Cart <strong>{count}</strong>
    </Link> : null}
  </>;
}
