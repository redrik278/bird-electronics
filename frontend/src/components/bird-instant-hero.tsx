'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {usePreferences} from './presentation-preferences';
import type {InstantHeroSlide} from '@/lib/bird-instant-hero';

/** React-owned, server-rendered carousel. Its first frame is part of the HTML. */
export function BirdInstantHero({slides,rotationSeconds}:{slides:InstantHeroSlide[];rotationSeconds:number}){
 const [current,setCurrent]=useState(0);
 const [paused,setPaused]=useState(false); // Selecting any slide stops autoplay.
 const [broken,setBroken]=useState<string[]>([]);
 const {language}=usePreferences();
 const bangla=language==='bn';
 useEffect(()=>{
  if(paused||slides.length<2)return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduced)return;
  const interval=window.setInterval(()=>setCurrent(i=>(i+1)%slides.length),Math.max(4,Math.min(20,rotationSeconds||6))*1000);
  return ()=>window.clearInterval(interval);
 },[paused,rotationSeconds,slides.length]);
 const available=slides.filter(s=>s.kind==='category'||!broken.includes(s.id));
 const slide=available[current%available.length]||available[0];
 if(!slide)return <section className="hero-primary appliance-hero bird-v41-hero-frame" aria-label="Bird Electronics"/>;
 const showImage=!!slide.image&&!broken.includes(slide.id);
 const categoryBn:Record<string,string>={'Televisions':'টেলিভিশন','Air Conditioners':'এয়ার কন্ডিশনার','Washing Machines':'ওয়াশিং মেশিন','Refrigerators & Freezers':'ফ্রিজ ও ফ্রিজার','Blenders & Mixers':'ব্লেন্ডার ও মিক্সার'};
 const shownLabel=bangla&&slide.kind==='category'?(categoryBn[slide.label]||slide.label):slide.label;
 const shownDescription=bangla&&slide.kind==='category'?'আপনার ঘরের জন্য উপযুক্ত অ্যাপ্লায়েন্সের সংগ্রহ দেখুন।':slide.description;
 return <section className="hero-primary appliance-hero bird-v41-hero-frame" aria-label="Bird Electronics featured appliances" aria-roledescription="carousel">
  <div className="bird-v41-hero-root"><div className="bird-v17-hero-card">
    <div className="bird-v17-hero-copy" aria-live="off">
      <span className="bird-v17-eyebrow">{bangla?(slide.kind==='product'?'অনুমোদিত স্টোরের পণ্য':'আমাদের কালেকশন দেখুন'):slide.eyebrow}</span>
      <h2 title={slide.label}>{shownLabel}</h2><p title={slide.description}>{shownDescription}</p>
      <div className="bird-v17-hero-actions"><Link href={slide.href}>{bangla?(slide.kind==='product'?'অনুমোদিত পণ্য দেখুন':'কালেকশন দেখুন'):(slide.kind==='product'?'Explore approved products':'Explore collection')} →</Link></div>
    </div>
    <div className="bird-v17-hero-image">
      {showImage?<img key={slide.id} src={slide.image!} alt={slide.alt} loading={current===0?'eager':'lazy'} fetchPriority={current===0?'high':'auto'} decoding="async" onError={()=>{setBroken(items=>items.includes(slide.id)?items:[...items,slide.id]);setCurrent(0);}}/>:<span className="bird-v17-no-photo">{bangla?'ছবি এখনো উপলব্ধ নয়':'Image currently unavailable'}</span>}
      <span className="bird-v17-photo-label">{bangla?(slide.imageLabel==='Product image'?'পণ্যের ছবি':'পণ্যের উদাহরণস্বরূপ ছবি'):slide.imageLabel}</span>
    </div>
    <div className="bird-v17-hero-controls"><div className="bird-v17-hero-pills">
      {available.map((s,i)=><button key={s.id} type="button" aria-current={i===current?'true':'false'} aria-label={`View feature ${i+1}: ${s.label}. Stop automatic rotation.`} onClick={()=>{setCurrent(i);setPaused(true);}}>{String(i+1).padStart(2,'0')}</button>)}
    </div></div>
  </div></div>
 </section>;
}
