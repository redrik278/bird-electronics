/* bird-v40 localized customer interface */
'use client';
import {useState} from 'react';
import {Translate} from './presentation-preferences';
import {usePreferences} from './presentation-preferences';
import Link from 'next/link';
import {Search,ArrowRight} from 'lucide-react';
import {categories} from '@/lib/catalog-shared';
const questions:Record<string,{label:string;choices:{name:string;q:string}[]}>= {
 'televisions':{label:'What television size are you looking for?',choices:[{name:'32 inch',q:'32-inch'},{name:'43 inch',q:'43-inch'},{name:'55 inch',q:'55-inch'},{name:'65 inch',q:'65-inch'}]},
 'air-conditioners':{label:'What cooling capacity do you need?',choices:[{name:'1 ton',q:'1 Ton'},{name:'1.5 ton',q:'1.5 Ton'},{name:'2 ton',q:'2 Ton'},{name:'Inverter',q:'Inverter'}]},
 'washing-machines':{label:'What is your preferred capacity or loading style?',choices:[{name:'7–8 kg',q:'8kg'},{name:'9–10 kg',q:'10kg'},{name:'Front load',q:'Front Load'},{name:'Top load',q:'Top Load'}]},
 'refrigerators':{label:'What are you shopping for?',choices:[{name:'150 liters',q:'150L'},{name:'200–250 liters',q:'236L'},{name:'Deep freezer',q:'Freezer'},{name:'Refrigerator',q:'Refrigerator'}]},
};
export function ApplianceFinder(){const {t}=usePreferences();const [category,setCategory]=useState('televisions'),[choice,setChoice]=useState(''),[budget,setBudget]=useState('');const q=questions[category];
 const params=new URLSearchParams();if(choice)params.set('q',choice);if(budget)params.set('maxPrice',budget);
 const href='/category/'+category+(params.toString()?'?'+params.toString():'');
 return <div className="finder-panel"><div><label htmlFor="finder-category"><Translate k={"1. Choose your appliance"}/></label><select id="finder-category" value={category} onChange={e=>{setCategory(e.target.value);setChoice('');}}>{categories.map(c=><option value={c.slug} key={c.slug}>{c.emoji} {t(c.title)}</option>)}</select></div>
 <div><label htmlFor="finder-preference">{t('2.')} {t(q?.label||'What kind of model do you prefer?')}</label><select id="finder-preference" value={choice} onChange={e=>setChoice(e.target.value)}><option value=""><Translate k={"Show all models"}/></option>{q?.choices.map(c=><option key={c.q} value={c.q}>{t(c.name)}</option>)}</select></div>
 <div><label htmlFor="finder-budget"><Translate k={"3. Maximum market reference price"}/></label><select id="finder-budget" value={budget} onChange={e=>setBudget(e.target.value)}><option value=""><Translate k={"Any budget"}/></option><option value="20000"><Translate k={"Up to ৳20,000"}/></option><option value="50000"><Translate k={"Up to ৳50,000"}/></option><option value="100000"><Translate k={"Up to ৳100,000"}/></option><option value="200000"><Translate k={"Up to ৳200,000"}/></option></select></div>
 <Link href={href} className="btn btn-dark"><Search size={19}/> <Translate k={"Browse matching category"}/> <ArrowRight size={18}/></Link><p className="form-note"><Translate k={"Prices are reference observations; filter further by price and brand on the catalog page. This guide is not a technical sizing guarantee."}/></p></div>;
}
