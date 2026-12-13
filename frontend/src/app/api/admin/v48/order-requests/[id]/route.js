import {sessionFor,sameOrigin} from '@/lib/auth';
import {getManagedOrderRequestDb,applyAdminOrderRequestAction} from '@/lib/v48/order-management-db.mjs';
import {readSmallJson,noStore} from '@/lib/v15/security.mjs';
export const runtime='nodejs';
export async function PATCH(request,{params}){
 if (!sameOrigin(request)) return noStore({ok:false,error:'Invalid request origin'},403);
 let identity;
 try{identity=await sessionFor(request)}
 catch{return noStore({ok:false,error:'Authentication unavailable'},503)}
 if(identity?.role!=='admin')return noStore({ok:false,error:'Administrator access required'},403);
 const {id}=await params;
 if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))return noStore({ok:false,error:'Invalid order ID'},400);
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))
   return noStore({ok:false,error:'JSON required'},415);
 let body;
 try{body=await readSmallJson(request,4000)}
 catch{return noStore({ok:false,error:'Invalid or oversized JSON'},400)}
 try{
  const db=await getManagedOrderRequestDb();
  const result=await applyAdminOrderRequestAction(db,id,identity.id,body);
  return noStore(result,result.ok?200:404);
 }catch(error){
  const message=String(error?.message||'');
  const allowed=new Set([
   'Invalid admin action','Enter a final price for every selected product',
   'Each final unit price must be a positive whole BDT amount',
   'Delivery charge must be a whole BDT amount from 0 to 100,000',
   'Invalid saved order quantity','Order total exceeds allowed amount',
   'Confirmed prices cannot be changed in this workflow','This status change is not allowed',
   'Save the final prices before confirming the order'
  ]);
  return noStore({ok:false,error:allowed.has(message)?message:'Could not update order request'},allowed.has(message)?409:503);
 }
}
