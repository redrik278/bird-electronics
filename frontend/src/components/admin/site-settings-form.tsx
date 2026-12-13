'use client';
import {useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import {defaultPresentation} from '@/lib/admin/v34.mjs';
import {apiFetch} from '@/lib/api-client';
type Content={announcementLeft:string;announcementRight:string;brandTagline:string;footerDescription:string};
const fields:[keyof Content,string,string][]=[
 ['announcementLeft','Top announcement · left','Shown on the left of the existing announcement bar'],
 ['announcementRight','Top announcement · right','Shown on the right of the existing announcement bar'],
 ['brandTagline','Brand tagline','Shown beneath the Bird Electronics wordmark'],
 ['footerDescription','Footer description','Shown beneath the footer wordmark'],
];
export function SiteSettingsForm(){
 const [form,setForm]=useState<Content>({...defaultPresentation});
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
 useEffect(()=>{let active=true;apiFetch('/api/admin/site-settings')
   .then(async r=>{const v=await r.json();if(!r.ok)throw new Error(v.error||'Load failed');return v;})
   .then(v=>{if(active){setForm({...defaultPresentation,...(v.presentation||{})});setLoading(false);}})
   .catch(e=>{if(active){setLoading(false);setError(e.message);}});
   return()=>{active=false;};},[]);
 async function save(e:FormEvent){e.preventDefault();setSaving(true);setError('');setNotice('');
  try{const response=await apiFetch('/api/admin/site-settings',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({presentation:form})});
  const result=await response.json();if(!response.ok)throw new Error(result.error||'Save failed');
  setNotice('Changes saved. Refresh the storefront to see the new header and footer text.');}
  catch(e){setError(e instanceof Error?e.message:'Save failed');}finally{setSaving(false);}}
 return <div className="be34-editor">
   <form onSubmit={save} className="be34-setting-form">
    {fields.map(([key,title,help])=><label key={key}><strong>{title}</strong><small>{help}</small>
      {key==='footerDescription'?<textarea rows={4} value={form[key]} maxLength={260} required onChange={e=>setForm(x=>({...x,[key]:e.target.value}))}/>:<input value={form[key]} maxLength={key==='announcementLeft'?120:key==='announcementRight'?100:70} required onChange={e=>setForm(x=>({...x,[key]:e.target.value}))}/>}
    </label>)}
    <button className="btn btn-dark" type="submit" disabled={loading||saving}>{saving?'Saving changes...':'Save storefront text'}</button>
    {notice&&<p role="status" className="be34-success">{notice}</p>}
    {error&&<p role="alert" className="be34-alert">{error}</p>}
   </form>
   <aside className="be34-preview"><span>LIVE TEXT PREVIEW</span><div className="be34-preview-announcement"><span>{form.announcementLeft}</span><span>{form.announcementRight}</span></div><div className="be34-preview-logo"><strong>BIRD ELECTRONICS</strong><small>{form.brandTagline}</small></div><div className="be34-preview-footer"><strong>Footer description</strong><p>{form.footerDescription}</p></div><p className="be34-preview-note">The preview shows text only. Your existing colors, layout, imagery and responsive design stay unchanged.</p></aside>
 </div>;
}
