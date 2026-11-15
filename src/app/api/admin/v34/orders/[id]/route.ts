import {NextRequest,NextResponse} from 'next/server';
import {sessionFor,sameOrigin} from '@/lib/auth';
import {db} from '@/lib/db';
import {allowedFulfillmentTransition} from '@/lib/admin/v34.mjs';
const headers={'Cache-Control':'private, no-store'};
const error=(message:string,status:number)=>NextResponse.json({error:message},{status,headers});
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 if(!sameOrigin(req))return error('Invalid request origin',403);
 let admin;
 try{admin=await sessionFor(req);}catch{return error('Authentication unavailable',503);}
 if(admin?.role!=='admin')return error('Administrator access required',403);
 const {id}=await params;
 if(!/^[a-f\d]{8}-([a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id))return error('Invalid order',400);
 const raw=await req.text();if(raw.length>500)return error('Request too large',413);
 let next:string,confirm:boolean;
 try{const v=JSON.parse(raw);next=v.status;confirm=v.confirm===true;}catch{return error('Invalid JSON',400);}
 if(!confirm||!['confirmed','shipped','delivered'].includes(next))return error('Explicit fulfillment confirmation required',400);
 try{
  const sql=db();
  const result=await sql.begin(async tx=>{
   const rows=await tx`SELECT status,payment_method,payment_status FROM v15_orders WHERE id=${id}::uuid FOR UPDATE`;
   if(!rows.length)return {error:'Order not found',status:404};
   const before=rows[0];
   if(!allowedFulfillmentTransition(before.status,next,before.payment_method))return {error:'Not an allowed fulfillment transition',status:409};
   if(before.payment_method.startsWith('manual_')&&before.payment_status!=='paid')return {error:'Manual wallet payment is not independently verified. Fulfillment blocked.',status:409};
   await tx`UPDATE v15_orders SET status=${next},updated_at=NOW() WHERE id=${id}::uuid`;
   await tx`INSERT INTO v15_audit(actor,action,subject,detail) VALUES(
    ${admin.id},'admin-fulfillment-status-change',${id},${JSON.stringify({from:before.status,to:next})}::jsonb)`;
   return {ok:true,status:next};
  });
  return NextResponse.json(result,{status:'ok' in result?200:result.status,headers});
 }catch{return error('Could not update order. No change was committed.',503);}
}
