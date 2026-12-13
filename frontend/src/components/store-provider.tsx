'use client';
import { createContext,useCallback,useContext,useEffect,useMemo,useState } from 'react';
import type { ReactNode } from 'react';
import type { CartEntry } from '@/lib/store';

type StoreContext={cart:CartEntry[];wishlist:string[];compare:string[];add:(id:string)=>void;setQty:(id:string,quantity:number)=>void;remove:(id:string)=>void;clear:()=>void;toggleWishlist:(id:string)=>void;toggleCompare:(id:string)=>void;notify:(msg:string)=>void};
const Context=createContext<StoreContext|null>(null);
function load<T>(key:string,fallback:T):T{try{const v=localStorage.getItem(key);return v?JSON.parse(v) as T:fallback;}catch{return fallback;}}
export function StoreProvider({children}:{children:ReactNode}){
 const [ready,setReady]=useState(false),[cart,setCart]=useState<CartEntry[]>([]),[wishlist,setWishlist]=useState<string[]>([]),[compare,setCompare]=useState<string[]>([]),[notice,setNotice]=useState('');
 useEffect(()=>{const frame=requestAnimationFrame(()=>{setCart(load('bird-cart',[]));setWishlist(load('bird-wishlist',[]));setCompare(load('bird-compare',[]));setReady(true);});return ()=>cancelAnimationFrame(frame);},[]);
 useEffect(()=>{if(ready)localStorage.setItem('bird-cart',JSON.stringify(cart));},[cart,ready]);
 useEffect(()=>{if(ready)localStorage.setItem('bird-wishlist',JSON.stringify(wishlist));},[wishlist,ready]);
 useEffect(()=>{if(ready)localStorage.setItem('bird-compare',JSON.stringify(compare));},[compare,ready]);
 // Toast changes should not invalidate the store context for every product card.
 const notify=useCallback((msg:string)=>setNotice(msg),[]);
 const value=useMemo<StoreContext>(()=>({
 cart,wishlist,compare,notify,
 add(id){setCart(old=>old.some(x=>x.id===id)?old.map(x=>x.id===id?{...x,quantity:Math.min(10,x.quantity+1)}:x):[...old,{id,quantity:1}]);setNotice('Added to cart');},
 setQty(id,quantity){setCart(old=>old.map(x=>x.id===id?{...x,quantity:Math.min(10,Math.max(1,quantity))}:x));},
 remove(id){setCart(old=>old.filter(x=>x.id!==id));},clear(){setCart([]);},
 toggleWishlist(id){setWishlist(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);setNotice('Wishlist updated');},
 toggleCompare(id){setCompare(old=>old.includes(id)?old.filter(x=>x!==id):old.length>=4?old:[...old,id]);setNotice('Comparison updated (up to 4 products)');}
 }),[cart,wishlist,compare,notify]);
 return <Context.Provider value={value}>{children}{notice&&<div className="toast" role="status" onClick={()=>setNotice('')}>{notice} <span>×</span></div>}</Context.Provider>;
}
export function useStore(){const v=useContext(Context);if(!v)throw new Error('StoreProvider missing');return v;}
