/* bird-v40 localized customer interface */
'use client';
import Link from 'next/link';
import {Translate} from './presentation-preferences';
import {useState} from 'react';
import {Heart,GitCompareArrows,ShoppingCart,Truck,ShieldCheck,CheckCircle,Minus,Plus} from 'lucide-react';
import {useStore} from './store-provider';
import {ProductArt} from './product-card';
import {usePreferences} from './presentation-preferences';
import type {Product} from '@/lib/catalog-shared';
export function ProductDetail({product}:{product:Product}){
 const {t,money}=usePreferences();const [qty,setQty]=useState(1);const {add,toggleWishlist,toggleCompare,wishlist,compare}=useStore();
 const research=product.catalogStatus==='research';
 return <div className="product-detail"><div className="product-gallery"><ProductArt product={product} large/>
  {research&&<div className="gallery-caption"><Translate k={"Product image is for identification. Please confirm the exact model and appearance before ordering."}/></div>}</div>
  <div className="detail-info"><div className="eyebrow">{product.brand.toUpperCase()} · {product.category.replace(/-/g,' ').toUpperCase()}</div><h1>{product.title}</h1><p className="detail-sub">{product.short}</p>
   {research?<div className="research-detail-notice"><strong>{product.referencePrice?'Secure checkout':'Price on request'}</strong><p>{product.referencePrice?'Add this product to your cart or choose Order Now. The checkout checks the approved selling price and available quantity before accepting an order.':'This product has no published selling price yet. Contact Bird Electronics for details.'}</p></div>
   :<span className="detail-status"><CheckCircle size={16}/>{product.stock>0?'Available for ordering':'Currently unavailable'}</span>}
   <div className="detail-price"><div>{research&&<span className="ref-label">{t("Market reference price")}</span>}<strong>{research?(product.referencePrice?money(product.referencePrice):t('Contact for price')):(product.price?money(product.price):t('Contact for price'))}</strong></div>{!research&&product.oldPrice&&<del>{money(product.oldPrice)}</del>}</div>
   <div className="detail-specs"><h3>{t("Product information")}</h3>{Object.entries(product.specs).slice(0,7).map(([k,v])=><div key={k}><span>{t(k)}</span><b>{v}</b></div>)}</div>
   {!research&&product.stock>0?<div className="purchase-row"><div className="qty-control"><button aria-label="Decrease quantity" onClick={()=>setQty(Math.max(1,qty-1))}><Minus size={16}/></button><b>{qty}</b><button aria-label="Increase quantity" onClick={()=>setQty(Math.min(10,qty+1))}><Plus size={16}/></button></div><button className="btn btn-dark detail-add" onClick={()=>{for(let i=0;i<qty;i++)add(product.id);}}><ShoppingCart size={19}/> {t("Add to cart")}</button></div>:
   <div className="research-actions"><Link href={'/support?product='+encodeURIComponent(product.title)} className="btn btn-dark">{t("Request availability")}</Link></div>}
   <div className="detail-aux"><button onClick={()=>toggleWishlist(product.id)}><Heart size={18} fill={wishlist.includes(product.id)?'currentColor':'none'}/>{wishlist.includes(product.id)?t('Saved'):t('Save model')}</button><button onClick={()=>toggleCompare(product.id)}><GitCompareArrows size={18}/>{compare.includes(product.id)?t('Added to compare'):t('Compare')}</button></div>
   <div className="detail-trust"><span><Truck size={20}/> <Translate k={"Delivery terms confirmed when an order is accepted"}/></span><span><ShieldCheck size={20}/> <Translate k={"Warranty requires supplier verification"}/></span></div><Link href="/policies" className="muted-link">{t("Store policies")}</Link>
  </div></div>;
}
