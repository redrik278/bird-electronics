import {NextRequest,NextResponse} from 'next/server';
import {sessionFor,sameOrigin} from '@/lib/auth';
import {db} from '@/lib/db';
import {defaultPresentation,publicPresentation,validatePresentation} from '@/lib/admin/v34.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store, max-age=0'};
const denied=()=>NextResponse.json({error:'Administrator access required'},{status:403,headers});
export async function GET(req:NextRequest){
 try{
  if((await sessionFor(req))?.role!=='admin')return denied();
  const rows=await db()`SELECT presentation,updated_at::text AS updated_at FROM v34_storefront_settings WHERE id=1`;
  return NextResponse.json({presentation:publicPresentation(rows[0]?.presentation||defaultPresentation),updatedAt:rows[0]?.updated_at||null},{headers});
 }catch{return NextResponse.json({error:'Site settings unavailable'},{status:503,headers});}
}
export async function PATCH(req:NextRequest){
 if(!sameOrigin(req))return NextResponse.json({error:'Invalid request origin'},{status:403,headers});
 try{
  const user=await sessionFor(req);
  if(user?.role!=='admin')return denied();
  const raw=await req.text();
  if(raw.length>3500)return NextResponse.json({error:'Request too large'},{status:413,headers});
  let presentation;
  try{presentation=validatePresentation(JSON.parse(raw));}
  catch(error){return NextResponse.json({error:error instanceof Error?error.message:'Invalid input'},{status:400,headers});}
  const sql=db();
  await sql.begin(async tx=>{
    await tx`INSERT INTO v34_storefront_settings(id,presentation,updated_by)
      VALUES(1,${JSON.stringify(presentation)}::jsonb,${user.id})
      ON CONFLICT(id) DO UPDATE SET presentation=EXCLUDED.presentation,
        updated_by=EXCLUDED.updated_by,updated_at=NOW()`;
    await tx`INSERT INTO v15_audit(actor,action,subject,detail) VALUES(
      ${user.id},'admin-site-presentation-updated','site',
      ${JSON.stringify({fields:Object.keys(presentation)})}::jsonb)`;
  });
  return NextResponse.json({ok:true,presentation},{headers});
 }catch{return NextResponse.json({error:'Could not save settings'},{status:503,headers});}
}
