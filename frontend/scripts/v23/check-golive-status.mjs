import {getDb, closeDb} from '../../src/lib/v15/db.mjs';

const target = new URL(process.env.DATABASE_URL || '');
if (target.hostname !== '127.0.0.1' || target.port !== '5433' || target.pathname !== '/bird_electronics' || target.username !== 'bird_app') {
  throw new Error('Unexpected database target');
}

const db = await getDb();
try {
  const [stats] = await db`
    SELECT COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE price_bdt>0)::int AS priced,
           COUNT(*) FILTER (WHERE active=TRUE)::int AS active,
           COUNT(*) FILTER (WHERE stock_available>0)::int AS stocked,
           COUNT(*) FILTER (WHERE active=TRUE AND stock_available>0 AND supplier_verified AND warranty_verified AND image_rights_verified)::int AS eligible
    FROM v15_products`;
  const [payments] = await db`
    SELECT to_regclass('public.v15_orders') IS NOT NULL AS orders_ready,
           to_regclass('public.v18_manual_claims') IS NOT NULL AS claims_ready,
           to_regclass('public.v18_cod_collections') IS NOT NULL AS cod_ready`;
  console.log('=== BIRD GO-LIVE STATUS ===');
  console.log(`Catalog: ${stats.total} total; ${stats.priced} priced; ${stats.active} published; ${stats.stocked} with stock; ${stats.eligible} eligible for checkout`);
  console.log(`Order tables: orders=${payments.orders_ready}; manual_claims=${payments.claims_ready}; cod=${payments.cod_ready}`);
} finally { await closeDb(); }
