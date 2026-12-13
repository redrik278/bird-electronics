import {NextRequest,NextResponse} from 'next/server';
import {getCatalogBrands} from '@/lib/catalog';
export async function GET(req:NextRequest){
 const category=(req.nextUrl.searchParams.get('category')||'').slice(0,50);
 return NextResponse.json({brands:await getCatalogBrands(category)},{headers:{'Cache-Control':'public, s-maxage=300, stale-while-revalidate=600'}});
}
