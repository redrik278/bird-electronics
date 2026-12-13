'use client';
import {useState} from 'react';
import {apiFetch} from '@/lib/api-client';
import styles from './admin-image-picker.module.css';

export function AdminImagePicker({initial='',name,onChange}:{initial?:string|null;name?:string;onChange?:(value:string)=>void}){
 const [reference,setReference]=useState(initial||'');
 const [file,setFile]=useState<File|null>(null);
 const [rights,setRights]=useState(false);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');
 const [success,setSuccess]=useState(false);
 function change(value:string){setReference(value);onChange?.(value);setSuccess(false);}
 async function upload(){
  if(!file||!rights||busy)return;
  setBusy(true);setNotice('');
  try{
   const body=new FormData();
   body.append('file',file);
   const storedResponse=await apiFetch('/api/admin/media/uploads',{method:'POST',body});
   const stored=await storedResponse.json();
   if(!storedResponse.ok||typeof stored.publicUrl!=='string')throw new Error(stored.error||'Upload unsuccessful');
   setReference(stored.publicUrl);onChange?.(stored.publicUrl);setSuccess(true);setFile(null);
   setNotice('Photo uploaded. Save the product or click Save image to apply it.');
  }catch(e){setNotice(e instanceof Error?e.message:'Could not upload this photo');}
  finally{setBusy(false);}
 }
 return <div className={styles.picker}>
  <label>Image URL (external HTTPS link or your uploaded photo)
   <input name={name} type="text" value={reference} maxLength={1200} onChange={e=>change(e.target.value)} placeholder="https://... or /uploads/bird-products/..." autoComplete="off"/>
  </label>
  <label>Or upload an image from your computer (JPEG, PNG, WebP; max 8 MB)
   <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{setFile(e.currentTarget.files?.[0]||null);setNotice('');setSuccess(false);}}/>
  </label>
  <label className={styles.rights}><input type="checkbox" checked={rights} onChange={e=>setRights(e.currentTarget.checked)}/>I own this image or have permission to use it on Bird Electronics.</label>
  <button type="button" disabled={!file||!rights||busy} onClick={()=>{void upload();}}>{busy?'Uploading…':'Upload selected image'}</button>
  {notice&&<p className={success?styles.message:styles.notice} role="status">{notice}</p>}
  {reference.startsWith('https://')&&<div className={styles.preview}><img src={reference} alt="Uploaded product preview"/>Saved as an HTTPS photo address. Apply it when you save the product.</div>}
 </div>;
}
