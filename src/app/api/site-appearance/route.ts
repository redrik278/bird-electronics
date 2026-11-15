import {NextResponse} from 'next/server';
import {db,databaseEnabled} from '@/lib/db';
import {defaultPresentation,publicPresentation} from '@/lib/admin/v34.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(){
  try{
    if(!databaseEnabled())return NextResponse.json({presentation:defaultPresentation});
    const rows=await db()`SELECT presentation FROM v34_storefront_settings WHERE id=1`;
    return NextResponse.json({presentation:publicPresentation(rows[0]?.presentation||defaultPresentation)},
      {headers:{'Cache-Control':'public, max-age=20, stale-while-revalidate=40'}});
  }catch{return NextResponse.json({presentation:defaultPresentation},
    {headers:{'Cache-Control':'public, max-age=5'}});}
}
