'use client';
import {useEffect,useState} from 'react';
import {defaultPresentation,publicPresentation} from '@/lib/admin/v34.mjs';
import {apiUrl} from '@/lib/api-base';
export type Presentation={announcementLeft:string;announcementRight:string;brandTagline:string;footerDescription:string};
let cache:Presentation|null=null;
let pending:Promise<Presentation>|null=null;
function load(){
 if(cache)return Promise.resolve(cache);
 if(pending)return pending;
 pending=fetch(apiUrl('/api/site-appearance'),{cache:'no-store'})
   .then(r=>{if(!r.ok)throw new Error('Site settings unavailable');return r.json();})
   .then(v=>{cache=publicPresentation(v.presentation) as Presentation;return cache;})
   .catch(()=>({...defaultPresentation} as Presentation))
   .finally(()=>{pending=null;});
 return pending;
}
export function useSitePresentationV34(){
 const [settings,setSettings]=useState<Presentation>(()=>cache||({...defaultPresentation} as Presentation));
 useEffect(()=>{let alive=true;void load().then(v=>{if(alive)setSettings(v);});return()=>{alive=false;};},[]);
 return settings;
}
