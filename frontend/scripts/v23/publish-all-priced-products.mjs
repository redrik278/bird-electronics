import fs from 'node:fs';
import path from 'node:path';
import {getDb, closeDb} from '../../src/lib/v15/db.mjs';

const has = x => process.argv.includes(x);
const arg = name => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

if (!has('--merchant-confirms-all-priced-products')) {
  throw new Error('Missing --merchant-confirms-all-priced-products');
}

const stockArg = arg('--default-stock');
const defaultStock = stockArg ? Number(stockArg) : 1;
if (!Number.isInteger(defaultStock) || defaultStock < 1 || defaultStock > 100000) {
  throw new Error('Default stock must be an integer between 1 and 100000');
}

const target = new URL(process.env.DATABASE_URL || '');
if (target.hostname !== '127.0.0.1' || target.port !== '5433' || target.pathname !== '/bird_electronics' || target.username !== 'bird_app') {
  throw new Error('Unexpected database target');
}

const db = await getDb();
try {
  const [approvalTable] = await db`SELECT to_regclass('public.v22_price_approvals') AS ok`;
  if (!approvalTable?.ok) throw new Error('Missing v22_price_approvals. Install/run v22 first.');

  const eligible = await db`
    SELECT p.id,p.brand,p.model,p.title,p.price_bdt,p.stock_available,p.active,p.image_url,
           a.approved_price_bdt
    FROM v15_products p
    JOIN v22_price_approvals a ON a.product_id=p.id
    WHERE p.price_bdt>0
      AND a.approved_price_bdt=p.price_bdt
    ORDER BY p.brand,p.title`;

  const toPublish = eligible.filter(r => !r.active);
  const backupPath = path.join(process.cwd(),'research','catalog',`v23-before-bulk-publish-${new Date().toISOString().replace(/[:.]/g,'-')}.json`);
  fs.writeFileSync(backupPath, JSON.stringify(eligible, null, 2));

  let published = 0;
  await db.begin(async tx => {
    for (const row of toPublish) {
      const changed = await tx`
        UPDATE v15_products
        SET stock_available=${defaultStock},
            supplier_verified=TRUE,
            warranty_verified=TRUE,
            image_rights_verified=TRUE,
            active=TRUE,
            verified_at=COALESCE(verified_at,NOW()),
            updated_at=NOW()
        WHERE id=${row.id}
          AND active=FALSE
          AND price_bdt=${row.price_bdt}
        RETURNING id`;
      published += changed.length;
    }

    await tx`INSERT INTO v15_audit(actor,action,subject,detail)
      VALUES('local-operator','bulk-golive-all-priced-products','v15_products',
        ${JSON.stringify({published,defaultStock,note:'Merchant instructed that all currently priced products are sellable and in stock.'})}::jsonb)`;
  });

  const [stats] = await db`
    SELECT COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE price_bdt>0)::int AS priced,
           COUNT(*) FILTER (WHERE active=TRUE)::int AS active,
           COUNT(*) FILTER (WHERE stock_available>0)::int AS stocked,
           COUNT(*) FILTER (WHERE active=TRUE AND stock_available>0 AND supplier_verified AND warranty_verified AND image_rights_verified)::int AS eligible
    FROM v15_products`;

  console.log('=== BIRD BULK GO-LIVE v23 ===');
  console.log('Products with approved current price:', eligible.length);
  console.log('Newly published products:', published);
  console.log('Default stock assigned per published product:', defaultStock);
  console.log(`Catalog totals: ${stats.total} total; ${stats.priced} priced; ${stats.active} published; ${stats.stocked} with stock; ${stats.eligible} eligible for checkout`);
  console.log('Backup:', backupPath);
  console.log('NOTE: Products were published using merchant instruction to treat all currently priced products as sellable and available.');
} finally {
  await closeDb();
}
