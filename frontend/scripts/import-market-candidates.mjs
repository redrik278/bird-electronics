/** Import research-only models to a separate PostgreSQL staging table. No live inventory writes. */
import fs from 'node:fs/promises';
import path from 'node:path';
import postgres from 'postgres';
const url=process.env.DATABASE_URL;
if(!url){console.error('DATABASE_URL is missing; database import skipped.');process.exit(1)}
const sourceFile=path.resolve('research/catalog/discovered-products.json');
const raw=JSON.parse(await fs.readFile(sourceFile,'utf8'));
if(!Array.isArray(raw)){throw new Error('Research data is not an array')}
const sql=postgres(url,{max:3,connect_timeout:10});
try{
 let completed=0,skipped=0;
 for(let i=0;i<raw.length;i+=100){
  const batch=raw.slice(i,i+100).filter(p=>p.catalogStatus==='research'&&p.modelKey&&p.sourceUrl&&p.stock===0&&p.price===0);
  skipped+=Math.min(100,raw.length-i)-batch.length;
  if(!batch.length)continue;
  const rows=batch.map(p=>({
   id:p.id,model_key:p.modelKey,title:p.title,brand:p.brand,model:p.model,category_slug:p.category,
   reference_price_bdt:p.referencePrice??null,source_url:p.sourceUrl,
   source_urls:JSON.stringify(p.sourceUrls||[p.sourceUrl]),image_reference_url:p.image||null,
   image_license_status:'unverified',specifications:JSON.stringify(p.specs||{}),
   observed_at:p.referenceCheckedAt||null
  }));
  await sql`INSERT INTO research_candidates ${sql(rows,'id','model_key','title','brand','model','category_slug','reference_price_bdt','source_url','source_urls','image_reference_url','image_license_status','specifications','observed_at')}
    ON CONFLICT(model_key) DO NOTHING`;
  completed+=batch.length;
  console.log('Validated research rows staged:',completed,'/',raw.length);
 }
 console.log(`Research staging completed: ${completed} accepted candidate rows, ${skipped} rejected; live products/orders unchanged.`);
}catch(e){console.error('Failed:',e.message);process.exitCode=1;}
finally{await sql.end()}
