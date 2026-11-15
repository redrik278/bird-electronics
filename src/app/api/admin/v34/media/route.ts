import {NextRequest,NextResponse} from 'next/server';
import {sessionFor} from '@/lib/auth';
import {db} from '@/lib/db';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
export async function GET(req:NextRequest){
 try{
  if((await sessionFor(req))?.role!=='admin')return NextResponse.json({error:'Forbidden'},{status:403,headers});
  const u=new URL(req.url),q=(u.searchParams.get('q')||'').trim().slice(0,90);
  const escaped=q.replace(/[\\%_]/g,s=>'\\'+s),needle=`%${escaped}%`;
  const rows=await db()`SELECT id,brand,model,title,image_url,image_rights_verified,
   active,updated_at::text AS version FROM v15_products
   WHERE (${q}='' OR title ILIKE ${needle} OR brand ILIKE ${needle} OR model ILIKE ${needle})
   ORDER BY brand,model,id LIMIT 25`;
  return NextResponse.json({products:rows},{headers});
 }catch{return NextResponse.json({error:'Images unavailable'},{status:503,headers});}
}
