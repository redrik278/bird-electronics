/* Bird Electronics v47 — secure unpaid customer orders for every listed model.
 * Merchant-approved payment amounts remain in the verified v15 order workflow.
 * These requests represent customer orders awaiting final store confirmation.
 */
import {validateCustomer, ORDER_REGIONS} from '../v15/rules.mjs';

const allowedMethods=new Set(['cod','manual_bkash','manual_nagad']);
export function validateOrderRequest(raw,selection){
  if (!raw || typeof raw!=='object' || raw.website) throw Error('Invalid order request');
  const customer=validateCustomer(raw.customer);
  const region=String(raw.region||'');
  const method=String(raw.method||'');
  if (!ORDER_REGIONS.has(region)) throw Error('Invalid delivery region');
  if (!allowedMethods.has(method)) throw Error('Invalid payment preference');
  if (!Array.isArray(selection)||!selection.length||selection.length>12) throw Error('Empty or oversized order');
  return {customer,region,method,items:selection};
}
export function resolveOrderRequestItems(selection,research,storeRows=[]){
  const bySlug=new Map(research.map(p=>[p.slug,p]));
  const storeSlugs=new Map(storeRows.map(p=>[p.slug,p]));
  const storeIds=new Map(storeRows.map(p=>[String(p.id),p]));
  return selection.map(req=>{
    const product=req.slug ? (bySlug.get(req.slug)||storeSlugs.get(req.slug)) : storeIds.get(req.legacyId);
    if (!product) throw Error('Selected product not found in the live catalog');
    const price=Number(product.catalogStatus==='research'?product.referencePrice:product.price);
    return {slug:String(product.slug),title:String(product.title).slice(0,220),brand:String(product.brand).slice(0,120),
      quantity:req.quantity,online_price_bdt:Number.isSafeInteger(price)&&price>0&&price<=10_000_000?price:null};
  });
}
