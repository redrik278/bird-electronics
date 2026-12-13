'use client';
/**
 * Bird Electronics v45: safe cart counter only.
 *
 * Earlier versions inserted a React portal into a server-rendered product page,
 * hid existing controls and watched the entire product subtree with a
 * observer. Next.js owns that subtree; DOM insertions during hydration
 * and streaming can invalidate navigation and crash the page.
 *
 * The actual purchase controls now live within ProductDetail's React tree.
 */
import {useCallback,useEffect,useState} from 'react';
import {CART_EVENT,countItems,readCart} from '@/lib/v19/request-cart.mjs';

export default function BirdProductActions(){
  const [count,setCount]=useState(0);
  const refresh=useCallback(()=>{
    try{setCount(countItems(readCart(window.localStorage)));}
    catch{setCount(0);}
  },[]);
  useEffect(()=>{
    refresh();
    window.addEventListener(CART_EVENT,refresh);
    window.addEventListener('storage',refresh);
    return ()=>{
      window.removeEventListener(CART_EVENT,refresh);
      window.removeEventListener('storage',refresh);
    };
  },[refresh]);
  return count>0?<a className="bird-v19-cart-dock" href="/order-review" aria-label={`Review shopping cart with ${count} items`}>
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 002 1.61h9.72a2 2 0 002-1.61L23 6H6"/></svg>
    Cart <strong>{count}</strong>
  </a>:null;
}
