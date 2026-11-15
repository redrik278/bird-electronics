import {submitManualClaim} from '../../../../lib/v18/claims.mjs';
import {readSmallJson,requireSameOrigin,noStore} from '../../../../lib/v15/security.mjs';
export const runtime='nodejs';
export async function POST(request){
 try{
  requireSameOrigin(request);
  const body=await readSmallJson(request,3000);
  const authorization=request.headers.get('authorization')||'';
  if(!authorization.startsWith('Bearer '))return noStore({ok:false,error:'Receipt authorization required'},401);
  const result=await submitManualClaim(body.orderId,authorization.slice(7),body.transactionRef,body.senderLast4);
  return noStore(result,201);
 }catch(error){
  const text=String(error?.message||'');
  const shown=new Set(['Invalid transaction reference','Invalid sender last four digits','Invalid receipt credentials','Payment claim window has expired','Order is not awaiting a manual payment claim','A payment claim already exists','Origin rejected','Checkout header missing','Request too large']);
  return noStore({ok:false,error:shown.has(text)?text:'Payment claim cannot be submitted. Contact the store for assistance.'},shown.has(text)?400:503);
 }
}
