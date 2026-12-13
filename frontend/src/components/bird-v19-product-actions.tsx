'use client';
import {useStore} from './store-provider';

export default function BirdProductActions(){
  const {cart}=useStore();
  const count=cart.reduce((sum,item)=>sum+item.quantity,0);
  return count>0?<a className="bird-v19-cart-dock" href="/cart" aria-label={`Review shopping cart with ${count} items`}>
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 002 1.61h9.72a2 2 0 002-1.61L23 6H6"/></svg>
    Cart <strong>{count}</strong>
  </a>:null;
}
