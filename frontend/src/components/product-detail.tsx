/* Bird Electronics v45: product actions live in React, never injected into its DOM. */
'use client';
import Link from 'next/link';
import {useState} from 'react';
import {Heart,GitCompareArrows,ShoppingCart,Truck,ShieldCheck,CheckCircle,Minus,Plus} from 'lucide-react';
import {Translate,usePreferences} from './presentation-preferences';
import {useStore} from './store-provider';
import {ProductArt} from './product-card';
import {CART_EVENT,addItem,readCart,writeCart} from '@/lib/v19/request-cart.mjs';
import type {Product} from '@/lib/catalog-shared';

export function ProductDetail({product}:{product:Product}){
  const {t,money}=usePreferences();
  const [qty,setQty]=useState(1);
  const [notice,setNotice]=useState('');
  const {toggleWishlist,toggleCompare,wishlist,compare}=useStore();
  const research=product.catalogStatus==='research';
  const displayPrice=research?product.referencePrice:product.price;
  const canShowOrderControls=true; // Every customer-visible listing can be submitted as an order.

  function addToCart(){
    try{
      let cart=readCart(window.localStorage);
      // Only the selection is stored in the browser. The checkout independently
      // validates merchant-approved price, stock and payment eligibility.
      for(let i=0;i<qty;i++)cart=addItem(cart,{slug:product.slug,title:product.title});
      writeCart(window.localStorage,cart);
      window.dispatchEvent(new Event(CART_EVENT));
      setNotice(t('Added to cart. Review your items when ready.'));
    }catch(error){
      setNotice(error instanceof Error?error.message:t('Could not add to cart'));
    }
  }

  return <div className="product-detail">
    <div className="product-gallery"><ProductArt product={product} large/>
      {research&&<div className="gallery-caption"><Translate k="Product image is for identification. Please confirm the exact model and appearance before ordering."/></div>}
    </div>
    <div className="detail-info">
      <div className="eyebrow">{product.brand.toUpperCase()} · {product.category.replace(/-/g,' ').toUpperCase()}</div>
      <h1>{product.title}</h1><p className="detail-sub">{product.short}</p>
      {research?
        <div className="research-detail-notice"><strong>Available to order</strong>
          <p>{product.referencePrice?'Choose Order Now or add to your cart. You can place the order even when store confirmation is needed.':'Choose Order Now. Bird Electronics will confirm the final selling price before any payment.'}</p>
        </div>:
        <span className="detail-status"><CheckCircle size={16}/>{product.stock>0?'Available for ordering':'Available to order — confirmation required'}</span>}
      <div className="detail-price"><div>{research&&<span className="ref-label">{t('Market reference price')}</span>}
        <strong>{displayPrice?money(displayPrice):t('Contact for price')}</strong></div>
        {!research&&product.oldPrice&&<del>{money(product.oldPrice)}</del>}
      </div>
      <div className="detail-specs"><h3>{t('Product information')}</h3>
        {Object.entries(product.specs||{}).slice(0,7).map(([key,value])=><div key={key}><span>{t(key)}</span><b>{value}</b></div>)}
      </div>
      {canShowOrderControls?<>
        <div className="purchase-row bird-v45-purchase">
          <div className="qty-control">
            <button type="button" aria-label="Decrease quantity" onClick={()=>setQty(n=>Math.max(1,n-1))}><Minus size={16}/></button>
            <b>{qty}</b>
            <button type="button" aria-label="Increase quantity" onClick={()=>setQty(n=>Math.min(5,n+1))}><Plus size={16}/></button>
          </div>
          <button type="button" className="btn btn-dark detail-add" onClick={addToCart}><ShoppingCart size={19}/> {t('Add to Cart')}</button>
          <a className="btn btn-dark bird-v19-buy" href={'/v15-checkout?buy='+encodeURIComponent(product.slug)}>{t('Order Now')}</a>
        </div>
        <p className="bird-v191-truth">{t('Final price and stock are checked securely when you place the order.')}</p>
        {notice&&<p className="bird-v19-feedback" role="status">{notice}</p>}
      </>:<div className="research-actions"><Link href={'/support?product='+encodeURIComponent(product.title)} className="btn btn-dark">{t('Request availability')}</Link></div>}
      <div className="detail-aux">
        <button type="button" onClick={()=>toggleWishlist(product.id)}><Heart size={18} fill={wishlist.includes(product.id)?'currentColor':'none'}/>{wishlist.includes(product.id)?t('Saved'):t('Save model')}</button>
        <button type="button" onClick={()=>toggleCompare(product.id)}><GitCompareArrows size={18}/>{compare.includes(product.id)?t('Added to compare'):t('Compare')}</button>
      </div>
      <div className="detail-trust"><span><Truck size={20}/><Translate k="Delivery terms confirmed when an order is accepted"/></span><span><ShieldCheck size={20}/><Translate k="Warranty requires supplier verification"/></span></div>
      <Link href="/policies" className="muted-link">{t('Store policies')}</Link>
    </div>
  </div>;
}
