'use client';
import {createContext,useContext,useEffect,useMemo,useState} from 'react';
import {Languages,Moon,Sun} from 'lucide-react';
import type {Locale,ThemeMode} from '@/lib/i18n';
import {translate,formatBDT} from '@/lib/i18n';
type PreferenceState={language:Locale;theme:ThemeMode;setLanguage:(v:Locale)=>void;setTheme:(v:ThemeMode)=>void;t:(s:string)=>string;money:(n:number)=>string};
const Preferences=createContext<PreferenceState|undefined>(undefined);
export function PreferenceProvider({children}:{children:React.ReactNode}){
 const [language,setLanguage]=useState<Locale>('en');
 const [theme,setTheme]=useState<ThemeMode>('light');
 const [restored,setRestored]=useState(false);
 useEffect(()=>{
   const id=window.requestAnimationFrame(()=>{
     try{
       const lang=localStorage.getItem('bird-language');const mode=localStorage.getItem('bird-theme');
       if(lang==='bn'||lang==='en')setLanguage(lang);
       if(mode==='dark'||mode==='light')setTheme(mode);
     }catch{}
     setRestored(true);
   });
   return ()=>window.cancelAnimationFrame(id);
 },[]);
 useEffect(()=>{if(!restored)return;document.documentElement.lang=language;try{localStorage.setItem('bird-language',language);}catch{}},[language,restored]);
 useEffect(()=>{if(!restored)return;document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;try{localStorage.setItem('bird-theme',theme);}catch{}},[theme,restored]);
 const state=useMemo(()=>({language,theme,setLanguage,setTheme,t:(s:string)=>translate(s,language),money:(n:number)=>formatBDT(n,language)}),[language,theme]);
 return <Preferences.Provider value={state}>{children}</Preferences.Provider>;
}
export function usePreferences(){const ctx=useContext(Preferences);if(!ctx)throw new Error('Missing PreferenceProvider');return ctx;}
export function Translate({k}:{k:string}){const {t}=usePreferences();return <>{t(k)}</>;}
export function CategoryName({name}:{name:string}){const {t}=usePreferences();return <>{t(name)}</>;}
export function PreferenceSwitch(){const {language,theme,setLanguage,setTheme,t}=usePreferences();return <div className="preference-switches" role="group" aria-label="Language and color theme">
 <button type="button" aria-label={language==='en'?'Switch to Bangla':'Switch to English'} title={language==='en'?'বাংলা':'English'} onClick={()=>setLanguage(language==='en'?'bn':'en')}><Languages size={17}/><span>{language==='en'?'বাংলা':'English'}</span></button>
 <button type="button" aria-label={theme==='light'?'Switch to dark mode':'Switch to light mode'} title={t(theme==='light'?'Dark':'Light')} onClick={()=>setTheme(theme==='light'?'dark':'light')}>{theme==='light'?<Moon size={17}/>:<Sun size={17}/>}<span>{t(theme==='light'?'Dark':'Light')}</span></button>
 </div>}
