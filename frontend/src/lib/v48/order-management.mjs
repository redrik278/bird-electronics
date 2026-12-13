/* Bird v48: admin-only, unpaid order-request quote and status rules.
   Never represents payment as received and never reserves stock. */
export const REQUEST_STATUSES = Object.freeze([
  'pending_confirmation','confirmed','processing','dispatched','delivered','cancelled'
]);
const NEXT = Object.freeze({
  pending_confirmation: ['confirmed','cancelled'],
  confirmed: ['processing','cancelled'],
  processing: ['dispatched','cancelled'],
  dispatched: ['delivered'],
  delivered: [], cancelled: []
});
const MAX_UNIT_BDT=10_000_000;
const MAX_DELIVERY_BDT=100_000;
const MAX_TOTAL_BDT=200_000_000;
export function parseFinalPrices(body,items) {
  if (!body || !Array.isArray(body.unitPricesBdt) || !Array.isArray(items) ||
      !items.length || body.unitPricesBdt.length !== items.length) throw Error('Enter a final price for every selected product');
  const unitPricesBdt = body.unitPricesBdt.map(value=>{
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value<1 || value>MAX_UNIT_BDT)
      throw Error('Each final unit price must be a positive whole BDT amount');
    return value;
  });
  const deliveryBdt=body.deliveryBdt;
  if (typeof deliveryBdt !== 'number' || !Number.isSafeInteger(deliveryBdt) || deliveryBdt<0 || deliveryBdt>MAX_DELIVERY_BDT)
    throw Error('Delivery charge must be a whole BDT amount from 0 to 100,000');
  let subtotalBdt=0;
  for(let i=0;i<items.length;i++){
    const quantity=items[i]?.quantity;
    if (!Number.isSafeInteger(quantity)||quantity<1||quantity>100)throw Error('Invalid saved order quantity');
    subtotalBdt+=unitPricesBdt[i]*quantity;
  }
  const totalBdt=subtotalBdt+deliveryBdt;
  if (!Number.isSafeInteger(totalBdt) || totalBdt>MAX_TOTAL_BDT) throw Error('Order total exceeds allowed amount');
  return {unitPricesBdt,deliveryBdt,subtotalBdt,totalBdt};
}
export function validateTransition(from,to,hasQuote){
  if (typeof to!=='string'||!NEXT[from]?.includes(to))throw Error('This status change is not allowed');
  if (to==='confirmed'&&!hasQuote)throw Error('Save the final prices before confirming the order');
  return to;
}
export function validateAdminMutation(body, saved){
  if(!body || typeof body!=='object' || Array.isArray(body) || typeof body.action!=='string')throw Error('Invalid admin action');
  if(body.action==='save_prices'){
    if(saved.status!=='pending_confirmation')throw Error('Confirmed prices cannot be changed in this workflow');
    return {action:'save_prices',quote:parseFinalPrices(body,saved.items)};
  }
  if(body.action==='set_status'){
    const quote = Array.isArray(saved.unit_prices_bdt)&&saved.unit_prices_bdt.length===saved.items.length &&
      Number.isSafeInteger(saved.total_bdt)&&saved.total_bdt>0;
    return {action:'set_status',status:validateTransition(saved.status,body.status,quote)};
  }
  throw Error('Invalid admin action');
}
