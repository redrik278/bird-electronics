// Explicitly attested stock importer. Dry run unless both --apply and --ack-real-stock are present.
import fs from 'node:fs';
import path from 'node:path';
import {getDb,closeDb} from '../../src/lib/v15/db.mjs';
import {parseCsv,validateActualInventoryRows,assertSaleEligibility} from './bulk-sales-rules.mjs';

const target=new URL(process.env.DATABASE_URL||'');
if(target.hostname!=='127.0.0.1'||target.port!=='5433'||target.pathname!=='/bird_electronics'||target.username!=='bird_app')throw new Error('Unexpected database target');
const fileIndex=process.argv.indexOf('--file');
if(fileIndex<0||!process.argv[fileIndex+1])throw new Error('Provide --file <verified-CSV-path>');
const file=path.resolve(process.argv[fileIndex+1]);
const attested=process.argv.includes('--ack-real-stock');
const apply=process.argv.includes('--apply');
if(apply&&!attested)throw new Error('To publish, explicitly include --ack-real-stock after checking supplier, stock, warranty and image rights');
const content=fs.readFileSync(file,'utf8');
const list=validateActualInventoryRows(parseCsv(content));
const ids=list.map(r=>r.id);
const db=await getDb();
try{
  const data=await db`SELECT p.id,p.brand,p.model,p.price_bdt,p.active,
    (a.product_id IS NOT NULL) AS price_approved,a.approved_price_bdt
    FROM v15_products p LEFT JOIN v22_price_approvals a ON a.product_id=p.id
    WHERE p.id=ANY(${ids}) ORDER BY p.id`;
  const byId=new Map(data.map(r=>[String(r.id).trim(),r]));
  for(const row of list){try{assertSaleEligibility(byId.get(row.id));}catch(e){throw new Error(`${row.id}: ${e.message}`);}}
  console.log(`Validated ${list.length} explicit merchant stock attestations.`);
  if(!apply){console.log('DRY RUN ONLY — no products published.');process.exitCode=0;}
  else{
    const snapshotPath=path.join(process.cwd(),'research','catalog',`v22-stock-before-${new Date().toISOString().replace(/[:.]/g,'-')}.json`);
    const snapshot=await db`SELECT id,price_bdt,stock_available,active,supplier_verified,warranty_verified,image_rights_verified,verified_at FROM v15_products WHERE id=ANY(${ids})`;
    fs.writeFileSync(snapshotPath,JSON.stringify(snapshot,null,2));
    await db.begin(async tx=>{
      const locked=await tx`SELECT p.id,p.brand,p.model,p.price_bdt,p.active,(a.product_id IS NOT NULL) AS price_approved,a.approved_price_bdt
        FROM v15_products p LEFT JOIN v22_price_approvals a ON a.product_id=p.id
        WHERE p.id=ANY(${ids}) ORDER BY p.id FOR UPDATE OF p`;
      const liveMap=new Map(locked.map(r=>[String(r.id).trim(),r]));
      for(const row of list){assertSaleEligibility(liveMap.get(row.id));}
      for(const row of list){
        await tx`UPDATE v15_products SET stock_available=${row.actualStock},supplier_verified=TRUE,warranty_verified=TRUE,
          image_rights_verified=TRUE,verified_at=NOW(),active=TRUE,updated_at=NOW()
          WHERE id=${row.id} AND active=FALSE`;
      }
      await tx`INSERT INTO v15_audit(actor,action,subject,detail)
        VALUES('local-operator','merchant-attested-stock-bulk-publish','v15_products',
         ${JSON.stringify({published:list.length,sourceFile:path.basename(file),note:'CSV supplied with explicit positive actual stock and YES flags for supplier/warranty/image-rights verification.'})}::jsonb)`;
    });
    console.log('LIVE VERIFIED PRODUCTS PUBLISHED:',list.length);
    console.log('Backup:',snapshotPath);
    console.log('Cash on Delivery and manual wallet orders can now be created for these products subject to checkout validation.');
  }
}catch(e){console.error('Bulk stock update failed:',e.message);process.exitCode=1;
}finally{await closeDb();}
