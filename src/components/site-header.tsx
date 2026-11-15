'use client';
import Link from 'next/link';
import './bird-footer-balance-v39.css';
import './bird-footer-clean-v40.css';
/* bird-v40 bilingual footer */
import {BirdSocialLinks} from './bird-social-links';
import {useRouter} from 'next/navigation';
import {useEffect,useState} from 'react';
import {CART_EVENT,countItems,readCart} from '@/lib/v19/request-cart.mjs';
import {Search,ShoppingCart,Heart,GitCompareArrows,UserRound,Menu,X,ArrowRight,MapPin,SlidersHorizontal} from 'lucide-react';
import {useStore} from './store-provider';
import {categories} from '@/lib/catalog-shared';
import {usePreferences,PreferenceSwitch} from './presentation-preferences';
import {useSitePresentationV34} from '@/lib/admin/use-site-presentation';
export function SiteHeader(){
 const {t}=usePreferences();
 const presentation=useSitePresentationV34();
 const router=useRouter(),{wishlist,compare}=useStore(),[menu,setMenu]=useState(false),[q,setQ]=useState('');
 const [count,setCount]=useState(0);
 useEffect(()=>{
  const refresh=()=>setCount(countItems(readCart(window.localStorage)));
  const frame=window.requestAnimationFrame(refresh);
  window.addEventListener(CART_EVENT,refresh);
  window.addEventListener('storage',refresh);
  return()=>{window.cancelAnimationFrame(frame);window.removeEventListener(CART_EVENT,refresh);window.removeEventListener('storage',refresh);};
 },[]);
 const search=(e:React.FormEvent)=>{e.preventDefault();router.push('/shop?q='+encodeURIComponent(q));setMenu(false)};
 return <>
  <div className="announcement"><div className="container announce-inner"><span>{t(presentation.announcementLeft)}</span><span>{t(presentation.announcementRight)}</span></div></div>
  <header className="site-header"><div className="container header-main">
  <Link href="/" className="brand" aria-label="Bird Electronics home"><div className="brand-mark"><svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M9 30C18 28 22 19 24 9c7 5 11 12 10 19 4-2 7-5 9-8-1 14-11 23-25 22l-9-12Z" fill="currentColor"/><path d="M8 30c9 0 17 3 23 9" stroke="#fff" strokeWidth="3" strokeLinecap="round"/></svg></div><div><strong>BIRD<span> ELECTRONICS</span></strong><small>{presentation.brandTagline}</small></div></Link>
  <form className="header-search" onSubmit={search}><Search size={20}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder={t("Search TVs, ACs, washing machines, kitchen appliances...")} aria-label="Search products"/><button type="submit">{t("Search")} <ArrowRight size={17}/></button></form>
  <nav className="header-actions" aria-label="Quick links"><Link href="/compare"><GitCompareArrows size={21}/><span>{t("Compare")}</span>{compare.length>0&&<b>{compare.length}</b>}</Link><Link href="/wishlist"><Heart size={21}/><span>{t("Wishlist")}</span>{wishlist.length>0&&<b>{wishlist.length}</b>}</Link><Link href="/account"><UserRound size={21}/><span>{t("Account")}</span></Link><Link href="/order-review" className="cart-action"><ShoppingCart size={22}/><span>{t("Cart")}</span>{count>0&&<b>{count}</b>}</Link></nav>
  <PreferenceSwitch/><button className="mobile-menu-btn" aria-label={menu?'Close navigation':'Open navigation'} aria-expanded={menu} onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button>
  </div></header>
  <div className="category-nav"><div className="container category-nav-inner"><Link href="/shop" className="all-categories"><Menu size={17}/> {t("All appliances")}</Link>{categories.slice(0,7).map(c=><Link href={'/category/'+c.slug} key={c.slug}>{t(c.title)}</Link>)}<Link href="/finder" className="category-highlight"><SlidersHorizontal size={17}/> {t("Appliance Finder")}</Link></div></div>
  {menu&&<div className="mobile-menu"><form onSubmit={search}><input value={q} onChange={e=>setQ(e.target.value)} placeholder={t("Search TVs, ACs, washing machines, kitchen appliances...")} aria-label="Search products"/><button type="submit"><Search size={18}/></button></form>{categories.map(c=><Link key={c.slug} href={'/category/'+c.slug} onClick={()=>setMenu(false)}><span>{c.emoji}</span>{t(c.title)}<ArrowRight size={16}/></Link>)}<Link href="/finder" onClick={()=>setMenu(false)}>🔎 {t("Appliance Finder")}</Link></div>}
  <nav className="mobile-bottom" aria-label="Mobile navigation"><Link href="/"><span>⌂</span>{t("Home")}</Link><Link href="/shop"><Search size={20}/>{t("Shop")}</Link><Link href="/finder"><SlidersHorizontal size={20}/>{t("Appliance Finder")}</Link><Link href="/order-review"><ShoppingCart size={20}/>{t("Cart")}{count?` (${count})`:''}</Link><Link href="/account"><UserRound size={20}/>{t("Account")}</Link></nav>
 </>;
}
export function SiteFooter(){const {t}=usePreferences();const presentation=useSitePresentationV34();return <footer className="site-footer"><div className="container footer-main"><div className="footer-about"><div className="footer-wordmark">BIRD <span>ELECTRONICS</span></div><p>{t(presentation.footerDescription)}</p><span className="footer-mini"><MapPin size={17}/> {t("Serving homes across Bangladesh")}</span><BirdSocialLinks/></div><div><h3>{t("Shop categories")}</h3><Link href="/category/televisions">{t("Televisions")}</Link><Link href="/category/air-conditioners">{t("Air Conditioners")}</Link><Link href="/category/washing-machines">{t("Washing Machines")}</Link><Link href="/category/refrigerators">{t("Refrigerators & Freezers")}</Link><address className="bird-v40-store-address"><span className="bird-v182-address-label">{t("Visit our Dhaka shop")}</span><span>{t("455 DIT Road, TV Center,")}<br/>{t("West Rampura, Dhaka")}</span><a href="https://www.google.com/maps/search/?api=1&query=455%20DIT%20Road%2C%20TV%20Center%2C%20West%20Rampura%2C%20Dhaka%2C%20Bangladesh" target="_blank" rel="noopener noreferrer">{t("Get directions")} ↗</a></address></div><div><h3>{t("Explore")}</h3><Link href="/shop">{t("All appliances")}</Link><Link href="/finder">{t("Appliance Finder")}</Link><Link href="/wishlist">{t("Wishlist")}</Link><Link href="/compare">{t("Compare models")}</Link></div><div><h3>{t("Information")}</h3><Link href="/support">{t("Contact & requests")}</Link><Link href="/register">{t("Create account")}</Link><Link href="/policies">{t("Policies")}</Link><Link href="/guides">{t("Buying guides")}</Link><Link href="/stores">{t("Store information")}</Link></div></div><div className="container footer-bottom" style={{justifyContent:"center",textAlign:"center"}}><span>© {new Date().getFullYear()} Bird Electronics. {t("All rights reserved.")}</span></div></footer>}
