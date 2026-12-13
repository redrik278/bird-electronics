/* bird-v40 localized customer interface */
'use client';
import Link from 'next/link';
import {Translate} from './presentation-preferences';
import { ArrowRight, Minus,Plus,Trash2, ShoppingBag } from 'lucide-react';
import { useStore } from './store-provider';
import type { Product } from '@/lib/catalog-shared';
import { taka } from '@/lib/catalog-shared';
import { ProductArt } from './product-card';
export function CartView({products,checkout=false}:{products:Product[];checkout?:boolean}){
 const {cart,setQty,remove}=useStore();const lines=cart.map(c=>({entry:c,product:products.find(p=>p.id===c.id)})).filter(x=>x.product!==undefined);const subtotal=lines.reduce((n,x)=>n+x.product!.price*x.entry.quantity,0);
 if(!cart.length)return <div className="empty-state"><ShoppingBag size={46}/><h2><Translate k={"Your cart is waiting"}/></h2><p><Translate k={"Find something you love and add it here."}/></p><Link href="/shop" className="btn btn-dark"><Translate k={"Start shopping"}/> <ArrowRight size={18}/></Link></div>;
 return <div className="cart-layout"><div className="cart-list">{lines.map(({entry,product})=><div key={entry.id} className="cart-line"><Link href={'/product/'+product!.slug}><ProductArt product={product!}/></Link><div className="cart-line-info"><Link href={'/product/'+product!.slug}>{product!.title}</Link><small>{product!.brand} · {product!.category}</small><strong>{taka(product!.price)}</strong></div><div className="qty-control"><button aria-label="Decrease quantity" onClick={()=>setQty(entry.id,entry.quantity-1)}><Minus size={15}/></button><b>{entry.quantity}</b><button aria-label="Increase quantity" onClick={()=>setQty(entry.id,entry.quantity+1)}><Plus size={15}/></button></div><button className="cart-remove" aria-label="Remove item" onClick={()=>remove(entry.id)}><Trash2 size={18}/></button></div>)}{lines.length!==cart.length&&<p className="warning-banner"><Translate k={"Some saved items are no longer available in the catalog. Remove them before checkout."}/></p>}</div><aside className="order-summary"><h2><Translate k={"Order summary"}/></h2><div><span><Translate k={"Subtotal"}/></span><b>{taka(subtotal)}</b></div><div><span><Translate k={"Delivery"}/></span><span><Translate k={"Calculated at checkout"}/></span></div><div className="summary-total"><span><Translate k={"Subtotal"}/></span><strong>{taka(subtotal)}</strong></div>{!checkout&&<Link className="btn btn-dark btn-full" href="/checkout"><Translate k={"Continue to checkout"}/> <ArrowRight size={18}/></Link>}<p><Translate k={"Final pricing and stock are verified on the server before an order is placed."}/></p></aside></div>;
}
