import {getDb} from '../../../../lib/v15/db.mjs';
import {readSmallJson,requireSameOrigin,noStore} from '../../../../lib/v15/security.mjs';
import {getResearchProducts} from '../../../../lib/catalog';
import {normalizeRequestedItems,planResearchProducts,resolveProducts} from '../../../../lib/v24/checkout-selection.mjs';
export const runtime='nodejs';

export async function POST(request){
  try {
    requireSameOrigin(request);
    const raw=await readSmallJson(request,5000);
    const selection=normalizeRequestedItems(raw?.items);
    if (!selection.length) return noStore({items:[],unavailable:[],shipping:{dhaka:0,outside:0}});
    const planned=planResearchProducts(selection,getResearchProducts());
    let matched=[];
    if (planned.lookup.length){
      const db=await getDb();
      const ids=planned.lookup.map(item=>item.id);
      const modelKeys=planned.lookup.map(item=>item.normalizedModel);
      matched=await db`
        SELECT id,brand,model,title,price_bdt,stock_available,image_url,active,
               supplier_verified,warranty_verified,image_rights_verified
        FROM v15_products
        WHERE id=ANY(${ids}) OR lower(trim(brand)) || '|' || lower(trim(model))=ANY(${modelKeys})`;
    }
    const result=resolveProducts(planned.lookup,planned.unavailable,matched);
    const price=key=>{const n=Number(process.env[key]||0);return Number.isSafeInteger(n)&&n>=0&&n<=100000?n:0;};
    return noStore({...result,shipping:{dhaka:price('V15_SHIPPING_DHAKA_BDT'),outside:price('V15_SHIPPING_OUTSIDE_BDT')}});
  } catch(error){
    const msg=String(error?.message||'');
    const invalid=['Invalid selected cart','Invalid selected product','Invalid product quantity','Duplicate selected product','Origin rejected','Checkout header missing','Request too large'].includes(msg);
    return noStore({error:invalid?msg:'Could not verify the selected cart'},invalid?400:503);
  }
}
