/* bird-v40 localized customer interface */
'use client';
import Link from 'next/link';
import {memo,useState} from 'react';
import {CART_EVENT,addItem,readCart,writeCart} from '@/lib/v19/request-cart.mjs';
import {Heart,GitCompareArrows,ShoppingCart,Check,ArrowUpRight,ArrowRight} from 'lucide-react';
import {categories} from '@/lib/catalog-shared';
import type {Product} from '@/lib/catalog-shared';
import {usePreferences} from './presentation-preferences';
import {useStore} from './store-provider';
export function ProductArt({product,large=false}:{product:Product;large?:boolean}){
 const [failed,setFailed]=useState(false);
 return <div className={'product-art'+(large?' product-art-large':'')+' appliance-art'} style={{background:`linear-gradient(155deg,${product.accent},#fff 80%)`}}>
  {product.image&&!failed?/* eslint-disable-next-line @next/next/no-img-element -- External reference photos are research-only until merchant supplies licensed assets. */
   <img src={product.image} alt={product.title} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>
   :<><div className="product-glow"/><span aria-hidden="true">{product.emoji}</span></>}
 </div>;
}
// Keep stateful actions separate from the image/text card. Cart/wishlist/compare
// events no longer force every large ProductCard and ProductArt to render again.
const QuickActions=memo(function QuickActions({id}:{id:string}){
 const {wishlist,toggleWishlist,compare,toggleCompare}=useStore();
 return <div className="quick-actions">
  <button type="button" aria-label="Add to wishlist" onClick={()=>toggleWishlist(id)}><Heart size={17} fill={wishlist.includes(id)?'currentColor':'none'}/></button>
  <button type="button" aria-label="Compare products" onClick={()=>toggleCompare(id)}>{compare.includes(id)?<Check size={17}/>:<GitCompareArrows size={17}/>}</button>
 </div>;
});
const AddCartButton=memo(function AddCartButton({slug,title}:{slug:string;title:string}){
 const {notify}=useStore();
 const addToCart=()=>{
  try{
   const next=addItem(readCart(window.localStorage),{slug,title});
   writeCart(window.localStorage,next);
   window.dispatchEvent(new Event(CART_EVENT));
   notify('Added to cart');
  }catch(error){notify(error instanceof Error?error.message:'Unable to add this product to the cart');}
 };
 return <button type="button" className="add-circle" aria-label={'Add '+title+' to cart'} title="Add to cart" onClick={addToCart}><ShoppingCart size={17} aria-hidden="true"/></button>;
});
function ProductCardImpl({product}:{product:Product}){
 const {t,money}=usePreferences();
 const research=product.catalogStatus==='research';
 return <article className="product-card appliance-card">
   <div className="product-image-wrap"><Link prefetch={false} href={'/product/'+product.slug} aria-label={'View '+product.title}><ProductArt product={product}/></Link>
     {!research&&product.badge&&<span className="product-badge">{product.badge}</span>}
     <QuickActions id={product.id}/>
   </div>
   <div className="product-body"><span className="product-category">{product.brand} · {t(categories.find(c=>c.slug===product.category)?.title||product.category)}</span><Link prefetch={false} className="product-title" href={'/product/'+product.slug}>{product.title}</Link><p className="product-spec">{product.short}</p>
    <div className="price-row appliance-price">{research?<div><span className="ref-label">{t("Market reference price")}</span><strong>{product.referencePrice?money(product.referencePrice):t('Ask for pricing')}</strong></div>:<strong>{product.price?money(product.price):t('Price on request')}</strong>}</div>
    <div className="product-bottom">
     {research?<Link prefetch={false} className="details-mini" href={'/product/'+product.slug} aria-label={'View '+product.title}><ArrowRight size={18}/></Link>:<span className="stock-pill"><span/>{product.stock>0?t('In stock'):t('Unavailable')}</span>}
     <AddCartButton slug={product.slug} title={product.title}/>
    </div>
   </div>
 </article>;
}
// Avoid re-rendering every product when catalog search inputs change.
export const ProductCard=memo(ProductCardImpl);
export function SectionHeading({eyebrow,title,href='/shop',linkText='View all'}:{eyebrow:string;title:string;href?:string;linkText?:string}){const {t}=usePreferences();return <div className="section-heading"><div><div className="eyebrow">{t(eyebrow)}</div><h2>{t(title)}</h2></div><Link href={href} className="text-link">{t(linkText)}<ArrowUpRight size={16}/></Link></div>;}
