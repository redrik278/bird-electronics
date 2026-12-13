/** Safely decode existing v47 JSONB order items across database driver formats.
 * Do not silently replace unreadable orders with an empty cart. */
export function decodeStoredOrderItems(raw) {
 let value=raw;
 for(let attempt=0;attempt<3&&typeof value==='string';attempt++){
  try{value=JSON.parse(value);}catch{throw Error('Stored order product data is not valid JSON');}
 }
 if(!Array.isArray(value)||value.length<1||value.length>12) throw Error('Stored order has missing product items');
 return value.map(item=>{
  if(!item||typeof item!=='object'||Array.isArray(item)||
     typeof item.title!=='string'||!item.title.trim()||
     !Number.isSafeInteger(item.quantity)||item.quantity<1||item.quantity>100)
   throw Error('Stored order has invalid product information');
  const price=item.online_price_bdt==null?null:Number(item.online_price_bdt);
  return {...item, online_price_bdt:price!==null&&Number.isSafeInteger(price)&&price>0&&price<=10_000_000?price:null};
 });
}
