import {getDb} from '../../../../../lib/v15/db.mjs';
import {secretHash,safeEq,noStore} from '../../../../../lib/v15/security.mjs';

export async function GET(request,{params}){
 try{
  const {id}=await params;if(!/^[a-f0-9-]{36}$/i.test(id))return noStore({error:'Not found'},404);
  const auth=request.headers.get('authorization')||'';
  if(!/^Bearer [A-Za-z0-9_-]{40,}$/.test(auth))return noStore({error:'Not found'},404);
  const token=auth.slice(7);const db=await getDb();
  const r=await db`SELECT id,receipt_hash,status,payment_status,total_bdt,shipping_bdt,created_at FROM v15_orders WHERE id=${id}`;
  if(!r.length||!safeEq(r[0].receipt_hash,secretHash('receipt:'+token)))return noStore({error:'Not found'},404);
  const {receipt_hash,...data}=r[0];return noStore({order:data});
 }catch{return noStore({error:'Unavailable'},503);}
}
