// Bird Electronics v21: read-only local activation diagnostics.
// Never display DATABASE_URL, V15_HASH_SECRET, or merchant receiving numbers.
import {getDb,closeDb} from '../../src/lib/v15/db.mjs';
import {enabledPaymentOptions} from '../../src/lib/v18/manual.mjs';

async function main() {
  const env = process.env;
  let url;
  try { url = new URL(env.DATABASE_URL || ''); }
  catch { throw new Error('DATABASE_URL is missing or invalid'); }
  if (url.protocol !== 'postgresql:' && url.protocol !== 'postgres:') throw new Error('Expected PostgreSQL DATABASE_URL');
  if (url.hostname !== '127.0.0.1' || url.port !== '5433' || url.pathname !== '/bird_electronics' || url.username !== 'bird_app') {
    throw new Error('Database target is not the dedicated Bird Electronics instance');
  }
  if (!/^.{32,}$/.test(String(env.V15_HASH_SECRET||''))) throw new Error('V15_HASH_SECRET is missing or too short');
  for (const name of ['V15_SHIPPING_DHAKA_BDT','V15_SHIPPING_OUTSIDE_BDT']) {
    const n = String(env[name]||'');
    if (!/^(0|[1-9]\d{0,5})$/.test(n) || Number(n) > 100000) throw new Error(name+' is not a valid approved delivery fee');
  }
  let total=0, active=0, stocked=0;
  const db = await getDb();
  try {
    const [tables] = await db`SELECT to_regclass('public.v15_products') AS products, to_regclass('public.v15_orders') AS orders, to_regclass('public.v18_manual_claims') AS manual_claims`;
    if (!tables.products || !tables.orders || !tables.manual_claims) throw new Error('Required database migrations are missing');
    const [r] = await db`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE active = TRUE AND stock_available > 0 AND price_bdt > 0 AND supplier_verified = TRUE AND warranty_verified = TRUE AND image_rights_verified = TRUE AND verified_at IS NOT NULL)::int AS approved, COUNT(*) FILTER (WHERE stock_available > 0)::int AS stocked FROM v15_products`;
    total=r.total;active=r.approved;stocked=r.stocked;
  } finally { await closeDb(); }
  console.log('=== BIRD PAYMENT ACTIVATION STATUS ===');
  console.log('Database: CONNECTED / bird_electronics (port 5433)');
  console.log('Required payment and order tables: PRESENT');
  console.log('Shipping Dhaka / outside (BDT): '+env.V15_SHIPPING_DHAKA_BDT+' / '+env.V15_SHIPPING_OUTSIDE_BDT);
  console.log('Catalog: '+total+' total; '+active+' approved for sale; '+stocked+' with stock');
  for (const m of enabledPaymentOptions(env)) console.log(m.label+': '+(m.enabled?'ENABLED':'NOT CONFIGURED'));
  console.log('Automatic gateway payments: '+((env.V15_ENABLE_LIVE_PAYMENTS==='true' || env.V15_ENABLE_SANDBOX_PAYMENTS==='true')?'CHECK SEPARATELY':'OFF'));
  if (!active) console.log('SAFETY: 0 approved/stocked products. Payment methods can be configured, but customers cannot create a valid order yet.');
  console.log('=== END STATUS ===');
}
main().catch(err=>{console.error('PAYMENT PREFLIGHT FAILED:',String(err?.message||err));process.exitCode=1;});
