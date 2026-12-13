import {getDb,closeDb} from '../../src/lib/v15/db.mjs';
import {enabledPaymentOptions} from '../../src/lib/v18/manual.mjs';
const target=new URL(process.env.DATABASE_URL||'');
if(target.hostname!=='127.0.0.1'||target.port!=='5433'||target.pathname!=='/bird_electronics'||target.username!=='bird_app')throw new Error('Unexpected database target');
const db=await getDb();
try{
  const [r]=await db`SELECT COUNT(*)::int AS total,
     COUNT(*) FILTER(WHERE price_bdt>0)::int AS priced,
     COUNT(*) FILTER(WHERE active)::int AS active,
     COUNT(*) FILTER(WHERE active AND stock_available>0 AND supplier_verified AND warranty_verified AND image_rights_verified AND verified_at IS NOT NULL AND price_bdt>0)::int AS truly_orderable,
     COUNT(*) FILTER(WHERE stock_available>0)::int AS stocked
     FROM v15_products`;
  const [ap]=await db`SELECT to_regclass('public.v22_price_approvals') AS present`;
  if(ap.present){
    const [a]=await db`SELECT COUNT(*)::int AS accepted FROM v22_price_approvals a JOIN v15_products p ON p.id=a.product_id WHERE p.price_bdt>0 AND p.price_bdt=a.approved_price_bdt`;
    console.log('Merchant-approved current prices:',a.accepted);
  }
  const [o]=await db`SELECT COUNT(*)::int AS orders FROM v15_orders`;
  console.log('=== BIRD SALES READINESS ===');
  console.log(`Catalog: ${r.total} products; ${r.priced} with price; ${r.stocked} with recorded stock; ${r.active} published; ${r.truly_orderable} eligible for real checkout`);
  console.log(`Saved orders: ${o.orders} (not automatically confirmed)`);
  for(const p of enabledPaymentOptions())console.log(`${p.label}: ${p.enabled?'CONFIGURED':'NOT CONFIGURED'}`);
  console.log(r.truly_orderable===0?'BLOCKED: No verified stock for order creation. Do not request customer payment yet.':'Order processing is eligible for verified items only; end-to-end checkout test still required.');
}finally{await closeDb();}
