import {NextRequest,NextResponse} from 'next/server';
import {sessionFor,sameOrigin} from '@/lib/auth';
import {db} from '@/lib/db';
import {parseReviewAction,reviewPayment} from '@/lib/admin/v37-payments.mjs';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const fail=(error:string,status:number)=>NextResponse.json({error},{status,headers});
export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 if(!sameOrigin(request))return fail('Invalid request origin',403);
 let admin:Awaited<ReturnType<typeof sessionFor>>;
 try{admin=await sessionFor(request);}catch{return fail('Authentication temporarily unavailable',503);}
 if(admin?.role!=='admin')return fail('Administrator access required',403);
 const {id}=await params;
 if(!/^[a-f\d]{8}-([a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id))return fail('Invalid order ID',400);
 let payload:unknown;
 try{const raw=await request.text();if(raw.length>1600)return fail('Request too large',413);payload=JSON.parse(raw);parseReviewAction(payload);}
 catch(error){return fail(error instanceof Error?error.message:'Invalid review request',400);}
 try{
  const result=await reviewPayment(db(),id,payload,admin.id);
  return NextResponse.json(result,{headers});
 }catch(error){
  const message=error instanceof Error?error.message:'';
  const clientErrors=['Manual claim is not pending review','Order not found','Manual claim not found','Provider ledger reference does not match customer claim','Provider ledger amount does not match the order total','COD remittance requires a delivered, unpaid COD order','Courier remittance does not equal the order total'];
  return fail(clientErrors.includes(message)?message:'Payment review failed; no change was committed',clientErrors.includes(message)?409:503);
 }
}
