#!/usr/bin/env node
/** Read-only model audit, writes a separate report; never rewrites discovered-products.json. */
import fs from 'node:fs';
import path from 'node:path';
const root=process.argv[2]||process.cwd();
const input=path.join(root,'research','catalog','discovered-products.json');
const output=path.join(root,'research','catalog','release-v12-catalog-audit.json');
const report={generatedAt:new Date().toISOString(),source:input,sourceExists:fs.existsSync(input),total:0,brands:{},categories:{},blockedBrands:[],duplicateKeys:[],invalidRecords:[],missingModels:0,missingImages:0,unverifiedImageRights:0,referencePriceMissing:0,researchPriceOrStockNonzero:0,verificationRequired:true};
if(report.sourceExists){
  let rows;
  try{rows=JSON.parse(fs.readFileSync(input,'utf8'));if(!Array.isArray(rows))throw Error('Expected a JSON array');}
  catch(e){console.error('CATALOG AUDIT FAILED TO READ INDEX:',e.message);process.exit(2);}
  const seen=new Map();report.total=rows.length;
  rows.forEach((r,i)=>{
    if(!r||typeof r!=='object'||!String(r.title||'').trim()||!String(r.brand||'').trim()||!String(r.slug||'').trim()){
      report.invalidRecords.push({index:i,reason:'missing title, brand or slug'});return;
    }
    const brand=String(r.brand).trim();const category=String(r.category||'unknown');
    report.brands[brand]=(report.brands[brand]||0)+1;report.categories[category]=(report.categories[category]||0)+1;
    if(/^(?:singer|rangs)(?:\s|$)/i.test(brand))report.blockedBrands.push({index:i,brand,slug:r.slug});
    const key=(brand+'|'+String(r.model||r.slug)).toLowerCase().replace(/[^a-z0-9|]/g,'');
    if(seen.has(key))report.duplicateKeys.push({index:i,first:seen.get(key),key});else seen.set(key,i);
    if(!r.model||!String(r.model).trim())report.missingModels++;
    if(!r.image||!String(r.image).startsWith('https://'))report.missingImages++;
    if(!r.imageRights||String(r.imageRights).toLowerCase().includes('unverified'))report.unverifiedImageRights++;
    if(!(Number(r.referencePrice)>0))report.referencePriceMissing++;
    if(Number(r.price)>0||Number(r.stock)>0)report.researchPriceOrStockNonzero++;
  });
}
fs.mkdirSync(path.dirname(output),{recursive:true});
const temporary=output+'.'+process.pid+'.tmp';fs.writeFileSync(temporary,JSON.stringify(report,null,2)+'\n');fs.renameSync(temporary,output);
console.log('BIRD RELEASE CATALOG AUDIT',JSON.stringify({total:report.total,brands:Object.keys(report.brands).length,categories:Object.keys(report.categories).length,blockedBrands:report.blockedBrands.length,duplicateKeys:report.duplicateKeys.length,missingModels:report.missingModels,missingImages:report.missingImages,unverifiedImageRights:report.unverifiedImageRights,referencePriceMissing:report.referencePriceMissing,researchPriceOrStockNonzero:report.researchPriceOrStockNonzero,report:output}));
if(report.blockedBrands.length||report.researchPriceOrStockNonzero)process.exitCode=3;
