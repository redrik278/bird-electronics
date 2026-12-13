import {NextResponse} from 'next/server';
import {sessionFor} from '@/lib/auth';
import {getDb} from '../../../../lib/v15/db.mjs';

export const dynamic = 'force-dynamic';
const headers = {'Cache-Control':'private, no-store, max-age=0'};

export async function GET(req) {
  try {
    const user = await sessionFor(req);
    if (user?.role !== 'admin') return NextResponse.json({error:'Forbidden'}, {status:403, headers});
    const u = new URL(req.url);
    const pageNum = Number(u.searchParams.get('page') || 1);
    const page = Number.isSafeInteger(pageNum) ? Math.min(1000,Math.max(1,pageNum)) : 1;
    const status = ['all','priced','unpriced','active','draft'].includes(u.searchParams.get('status')) ? u.searchParams.get('status') : 'all';
    const q = String(u.searchParams.get('q') || '').trim().slice(0,100);
    // ILIKE parameters use bound values. Escape wildcard characters so search is literal.
    const escaped = q.replace(/[\\%_]/g, s=>'\\'+s);
    const needle = `%${escaped}%`;
    const db = await getDb();
    const whereStatus = status;
    // Query explicitly repeats predicates to keep all user inputs bound by postgres.js.
    const [summary] = await db`SELECT COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE price_bdt > 0)::int AS priced,
      COUNT(*) FILTER (WHERE active)::int AS active,
      COUNT(*) FILTER (WHERE stock_available > 0)::int AS stocked
      FROM v15_products`;
    const [match] = await db`SELECT COUNT(*)::int AS total FROM v15_products
      WHERE (${q}='' OR title ILIKE ${needle} OR brand ILIKE ${needle} OR model ILIKE ${needle})
        AND (${whereStatus}='all'
          OR (${whereStatus}='priced' AND price_bdt>0)
          OR (${whereStatus}='unpriced' AND price_bdt=0)
          OR (${whereStatus}='active' AND active)
          OR (${whereStatus}='draft' AND NOT active))`;
    const limit = 25;
    const rows = await db`SELECT id,brand,model,title,category,price_bdt,stock_available,active,
      supplier_verified,warranty_verified,image_rights_verified,verified_at,
      updated_at::text AS version
      FROM v15_products
      WHERE (${q}='' OR title ILIKE ${needle} OR brand ILIKE ${needle} OR model ILIKE ${needle})
        AND (${whereStatus}='all'
          OR (${whereStatus}='priced' AND price_bdt>0)
          OR (${whereStatus}='unpriced' AND price_bdt=0)
          OR (${whereStatus}='active' AND active)
          OR (${whereStatus}='draft' AND NOT active))
      ORDER BY brand,model,id
      LIMIT ${limit} OFFSET ${(page-1)*limit}`;
    return NextResponse.json({products:rows,page,pageSize:limit,filteredTotal:match.total,summary},{headers});
  } catch {
    return NextResponse.json({error:'Inventory temporarily unavailable'},{status:503,headers});
  }
}
