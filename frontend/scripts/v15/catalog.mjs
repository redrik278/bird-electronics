import {getDb,closeDb} from '../../src/lib/v15/db.mjs';
import {prepareResearchCatalog} from '../../src/lib/v15/catalog-core.mjs';
import {readCatalog,safeWrite,requireConfirmation} from './_shared.mjs';
const mode=process.argv[2]||'audit';
try{
 const records=readCatalog();const prepared=prepareResearchCatalog(records);
 const report={date:new Date().toISOString(),sourceRecords:records.length,uniqueCandidates:prepared.items.length,duplicates:prepared.duplicates.length,missingModelOrKey:prepared.missingModels.length,excludedBrandRows:prepared.excluded.length,invalidRows:prepared.invalid.length,sourceUnmodified:true,approvedInventoryAutomatically:0,duplicateSample:prepared.duplicates.slice(0,35),missingModelSample:prepared.missingModels.slice(0,35)};
 const reportPath=safeWrite('research/catalog/v15-catalog-audit.json',report);
 console.log('V15 CATALOG AUDIT',JSON.stringify({...report,duplicateSample:undefined,missingModelSample:undefined,report:reportPath}));
 if(mode==='import'){
  requireConfirmation();const db=await getDb();
  // Upsert only descriptive research fields. Never overwrites merchant-approved prices, stock or license flags.
  let inserted=0;
  for(const item of prepared.items){
   const rows=await db`INSERT INTO v15_products(id,research_key,brand,model,title,category,image_url) VALUES(${item.id},${item.key},${item.brand},${item.model},${item.title},${item.category},${item.image_url}) ON CONFLICT (research_key) DO NOTHING RETURNING id`;
   inserted+=rows.length;
  }
  console.log('V15 RESEARCH IMPORT',JSON.stringify({inserted,existingOrSkipped:prepared.items.length-inserted,autoApproved:0}));
 }else if(mode!=='audit')throw new Error('Use audit or import --yes');
}catch(e){console.error('V15 catalog:',e.message);process.exitCode=1;}finally{await closeDb();}
