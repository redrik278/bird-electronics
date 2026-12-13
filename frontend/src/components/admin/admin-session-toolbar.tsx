'use client';
import Link from 'next/link';
import {useState} from 'react';
import {LayoutDashboard,LogOut} from 'lucide-react';
import {apiFetch,clearSession} from '@/lib/api-client';

export function AdminSessionToolbar(){
  const [signingOut,setSigningOut]=useState(false);
  const [error,setError]=useState('');
  async function signOut(){
    if(signingOut)return;
    setSigningOut(true);setError('');
    try{
      const response=await apiFetch('/api/auth/logout',{method:'POST'});
      clearSession();
      if(!response.ok)throw new Error('Sign out failed. Please try again.');
      // Full navigation clears authenticated RSC/client state after cookie removal.
      window.location.replace('/login');
    }catch(e){
      setError(e instanceof Error?e.message:'Could not sign out. Please try again.');
      setSigningOut(false);
    }
  }
  return <div className="be343-admin-toolbar" aria-label="Administrator navigation">
    <div className="be343-admin-toolbar-inner">
      <Link href="/admin" className="be343-admin-home"><LayoutDashboard size={17} aria-hidden="true"/> Admin dashboard</Link>
      <div className="be343-admin-actions">
        {error&&<span className="be343-admin-error" role="alert">{error}</span>}
        <button type="button" onClick={signOut} disabled={signingOut} className="be343-admin-signout">
          <LogOut size={16} aria-hidden="true"/> {signingOut?'Signing out…':'Sign out'}
        </button>
      </div>
    </div>
  </div>;
}
