'use client';
import {useEffect,useState,type ReactNode} from 'react';
import {useRouter} from 'next/navigation';
import {apiFetch} from '@/lib/api-client';

export function AdminGate({children}:{children:ReactNode}){
  const router=useRouter();
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    let active=true;
    apiFetch('/api/auth/me').then(response=>response.json()).then(body=>{
      if(!active)return;
      if(body.user?.role==='admin')setReady(true);
      else router.replace(body.user?'/account':'/login');
    }).catch(()=>router.replace('/login'));
    return()=>{active=false;};
  },[router]);
  if(!ready)return <p className="container inner-page">Checking access…</p>;
  return children;
}
