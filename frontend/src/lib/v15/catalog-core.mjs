import crypto from 'node:crypto';
import {normalBrand,researchKey,TARGET_BRANDS_EXCLUDED} from './rules.mjs';
export function prepareResearchCatalog(records){
 if(!Array.isArray(records))throw new Error('Catalog must be an array');
 const seen=new Map(),duplicates=[],missingModels=[],excluded=[],invalid=[];
 records.forEach((r,index)=>{
  if(!r||typeof r!=='object'){invalid.push(index);return;}
  const brand=normalBrand(r.brand);
  if(TARGET_BRANDS_EXCLUDED.has(brand)){excluded.push(index);return;}
  const key=researchKey(r);if(!key){missingModels.push(index);return;}
  if(seen.has(key)){duplicates.push({index,first:seen.get(key).sourceIndex,key});return;}
  const id=crypto.createHash('md5').update(key).digest('hex');
  seen.set(key,{id,sourceIndex:index,key,brand:String(r.brand).trim(),model:String(r.model||r.modelNumber||r.model_number).trim(),category:String(r.category).trim(),title:String(r.title||r.name||'').trim().slice(0,350)||String(r.brand)+' '+String(r.model),image_url:null});
 });
 return {items:[...seen.values()],duplicates,missingModels,excluded,invalid};
}
