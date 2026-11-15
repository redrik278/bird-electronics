// Explicit merchant-approved PRICES only. This never publishes products or fabricates stock.
import fs from 'node:fs';
import path from 'node:path';
import {getDb,closeDb} from '../../src/lib/v15/db.mjs';
import {toCsv} from './bulk-sales-rules.mjs';

const target=new URL(process.env.DATABASE_URL||'');
if(target.hostname!=='127.0.0.1'||target.port!=='5433'||target.pathname!=='/bird_electronics'||target.username!=='bird_app'){
  throw new Error('Refusing database changes: expected dedicated Bird Electronics database at 127.0.0.1:5433');
}
if(!process.argv.includes('--merchant-accepts-existing-prices'))throw new Error('Explicit merchant price approval flag required');

const base=path.join(process.cwd(),'research','catalog');fs.mkdirSync(base,{recursive:true});
const timestamp=new Date().toISOString().replace(/[:.]/g,'-');
const db=await getDb();
try{
  const products=await db`SELECT id,title,brand,model,price_bdt,stock_available,active,supplier_verified,warranty_verified,image_rights_verified,verified_at
    FROM v15_products ORDER BY id`;
  const snapshot=path.join(base,`v22-before-price-approval-${timestamp}.json`);
  fs.writeFileSync(snapshot,JSON.stringify(products,null,2));
  const [tables]=await db`SELECT to_regclass('public.v15_audit') AS audit_table`;
  if(!tables.audit_table)throw new Error('Missing existing v15 audit table');
  let newlyAcceptedOrRefreshed=0;
  await db.begin(async tx=>{
    await tx`CREATE TABLE IF NOT EXISTS v22_price_approvals (
       product_id CHAR(32) PRIMARY KEY REFERENCES v15_products(id),
       approved_price_bdt INTEGER NOT NULL CHECK (approved_price_bdt>0),
       approved_by TEXT NOT NULL,
       approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    const r=await tx`INSERT INTO v22_price_approvals(product_id,approved_price_bdt,approved_by)
       SELECT id,price_bdt,'merchant-confirmation-2026-11-14' FROM v15_products
       WHERE price_bdt>0
       ON CONFLICT(product_id) DO UPDATE SET
         approved_price_bdt=EXCLUDED.approved_price_bdt,
         approved_at=NOW(),approved_by=EXCLUDED.approved_by
       WHERE v22_price_approvals.approved_price_bdt IS DISTINCT FROM EXCLUDED.approved_price_bdt
       RETURNING product_id`;
    newlyAcceptedOrRefreshed=r.length;
    await tx`INSERT INTO v15_audit(actor,action,subject,detail)
       VALUES('local-operator','merchant-price-approval-bulk','v15_products',
       ${JSON.stringify({newOrRefreshedApprovals:newlyAcceptedOrRefreshed,note:'Merchant approved existing nonzero prices; no stock, product verification or live status was changed.'})}::jsonb)`;
  });
  const rows=await db`SELECT p.id,p.title,p.brand,p.model,p.price_bdt,p.active,p.stock_available,
     a.approved_price_bdt
     FROM v15_products p JOIN v22_price_approvals a ON a.product_id=p.id
     WHERE p.price_bdt>0 AND a.approved_price_bdt=p.price_bdt ORDER BY p.brand,p.model,p.id`;
  const template=path.join(base,'bird-v22-verified-inventory-template.csv');
  fs.writeFileSync(template,'\uFEFF'+toCsv(rows.map(r=>({
    id:String(r.id).trim(),title:r.title,brand:r.brand,model:r.model,
    merchant_approved_price_bdt:r.price_bdt,
    actual_stock:'',supplier_verified:'NO',warranty_verified:'NO',image_rights_verified:'NO'
  })),['id','title','brand','model','merchant_approved_price_bdt','actual_stock','supplier_verified','warranty_verified','image_rights_verified']));
  const [counts]=await db`SELECT COUNT(*)::int AS total,
     COUNT(*) FILTER(WHERE price_bdt>0)::int AS priced,
     COUNT(*) FILTER(WHERE active)::int AS active,
     COUNT(*) FILTER(WHERE stock_available>0)::int AS stocked FROM v15_products`;
  console.log('=== BIRD ELECTRONICS v22 PRICE APPROVAL ===');
  console.log('Products:',counts.total);
  console.log('Products with saved prices:',counts.priced);
  console.log('New or refreshed price approvals:',newlyAcceptedOrRefreshed);
  console.log('Merchant price approvals matching current stored price:',rows.length);
  console.log('Products live:',counts.active);
  console.log('Products with real stock recorded:',counts.stocked);
  console.log('Backup:',snapshot);
  console.log('Bulk inventory template:',template);
  console.log('No stock, supplier/warranty/image verification, orders or payment flags were modified.');
}catch(e){console.error('Price approval failed:',e.message);process.exitCode=1;
}finally{await closeDb();}
