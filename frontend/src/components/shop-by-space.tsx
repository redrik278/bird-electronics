/* bird-v40 localized customer interface */
'use client';
import Link from 'next/link';
import {Translate} from './presentation-preferences';
import {useState,type CSSProperties} from 'react';
import {ArrowUpRight,Armchair,CookingPot,Wind,WashingMachine,Lightbulb,ChevronRight} from 'lucide-react';
import {usePreferences} from './presentation-preferences';
const rooms=[
 {id:'living',label:'Living room',sub:'Cinematic evenings',eyebrow:'ROOM 01 / ENTERTAINMENT',title:'Make room for wonder.',description:'Sharp visuals, comforting sound and a little more magic after dark.',category:'televisions',cta:'Explore televisions',accent:'#103c4b',tone:'#afd5dc',type:'tv'},
 {id:'cooling',label:'Cool comfort',sub:'Fresh air, every day',eyebrow:'ROOM 02 / CLIMATE',title:'Your calm, cooled down.',description:'Discover climate solutions that fit the way your home feels.',category:'air-conditioners',cta:'Explore air conditioners',accent:'#10505b',tone:'#c9e8e9',type:'ac'},
 {id:'kitchen',label:'The kitchen',sub:'Everyday rituals',eyebrow:'ROOM 03 / KITCHEN',title:'Beautifully effortless days.',description:'Little helpers for big ideas, quick breakfasts and slower Sundays.',category:'blenders',cta:'Explore kitchen essentials',accent:'#704e38',tone:'#f6d6ae',type:'kitchen'},
 {id:'laundry',label:'Laundry space',sub:'Fresh starts here',eyebrow:'ROOM 04 / LAUNDRY',title:'Care, without the chore.',description:'Considered machines that bring a gentler rhythm to everyday life.',category:'washing-machines',cta:'Explore washing machines',accent:'#394b72',tone:'#cbd8f2',type:'wash'},
] as const;
export function ShopBySpace(){
 const [room,setRoom]=useState(0);const {t}=usePreferences();const active=rooms[room];
 return <section className="container space-studio" aria-label={t('Explore by room')}>
  <div className="space-studio-heading"><div><div className="eyebrow">{t("THE BIRD EDIT · AN INTERACTIVE SHOWROOM")}</div><h2>{t('A home, imagined around you.')}</h2><p>{t('Choose a space and explore appliances made for moments that matter.')}</p></div><div className="space-studio-counter"><Lightbulb size={18}/><span>EXPLORE / 0{room+1} — 04</span></div></div>
  <div className="space-studio-layout"><div className="space-studio-choices" role="tablist" aria-label={t('Explore by room')}>
  {rooms.map((item,i)=>{const Icon=[Armchair,Wind,CookingPot,WashingMachine][i];return <button key={item.id} type="button" role="tab" id={'space-tab-'+item.id} tabIndex={i===room?0:-1} aria-selected={i===room} aria-controls="space-panel" onClick={()=>setRoom(i)} onKeyDown={e=>{let next=i;if(e.key==='ArrowRight'||e.key==='ArrowDown')next=(i+1)%rooms.length;else if(e.key==='ArrowLeft'||e.key==='ArrowUp')next=(i+rooms.length-1)%rooms.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=rooms.length-1;else return;e.preventDefault();setRoom(next);const tabs=e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role=tab]');tabs?.[next]?.focus();}} className={'space-room-choice'+(room===i?' is-active':'')}><span className="space-room-icon"><Icon size={24}/></span><span className="space-room-copy"><strong>{t(item.label)}</strong><small>{t(item.sub)}</small></span><ChevronRight size={18}/></button>})}
  </div><div className={'space-studio-panel space-scene-'+active.type} role="tabpanel" id="space-panel" aria-labelledby={'space-tab-'+active.id} style={{'--space-accent':active.accent,'--space-tone':active.tone} as CSSProperties}>
   <div className="space-scene-art" aria-hidden="true"><div className="scene-halo"/><div className="scene-floor"/><div className="scene-window"/><div className="scene-tv"><span>bird<span>•</span>home</span></div><div className="scene-tv-console"/><div className="scene-ac"><i/><i/><i/></div><div className="scene-kitchen"><i/><i/></div><div className="scene-washer"><i/><b/></div><div className="scene-plant"><i/><b/></div></div>
   <div className="space-panel-copy"><span className="space-panel-eyebrow">{t(active.eyebrow)}</span><h3>{t(active.title)}</h3><p>{t(active.description)}</p><Link href={'/category/'+active.category} className="space-panel-cta">{t(active.cta)} <ArrowUpRight size={18}/></Link></div>
   <div className="space-panel-index" aria-hidden="true">0{room+1}</div>
  </div></div>
  <div className="space-studio-footer"><span><Translate k={"FOUR SPACES · UNLIMITED POSSIBILITIES"}/></span><Link href="/finder">{t('Find your perfect match')} <ArrowUpRight size={16}/></Link></div>
 </section>;
}
