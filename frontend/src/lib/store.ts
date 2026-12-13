import type { Product } from './catalog-shared';
export type CartEntry={id:string;quantity:number};
export type DeliveryInput={name:string;email:string;phone:string;address:string;area:'dhaka'|'outside'};
function configuredFee(value:string|undefined):number|null{
 if(!value||!/^\d{1,5}$/.test(value))return null;
 const fee=Number(value);
 return Number.isSafeInteger(fee)&&fee>=0&&fee<=10000?fee:null;
}
export function shippingConfigured(){
 return configuredFee(process.env.NEXT_PUBLIC_SHIPPING_DHAKA_BDT)!==null
  &&configuredFee(process.env.NEXT_PUBLIC_SHIPPING_OUTSIDE_BDT)!==null;
}
/** For previews, zero means unconfigured, never a free-shipping claim. */
export const shippingFee=(area:'dhaka'|'outside')=>configuredFee(
 area==='dhaka'?process.env.NEXT_PUBLIC_SHIPPING_DHAKA_BDT:process.env.NEXT_PUBLIC_SHIPPING_OUTSIDE_BDT
)??0;
export function totals(items:{product:Product;quantity:number}[],area:'dhaka'|'outside'){
 const subtotal=items.reduce((sum,x)=>sum+x.product.price*x.quantity,0);
 return {subtotal,shipping:shippingFee(area),total:subtotal+shippingFee(area)};
}
export function validCart(data:unknown):data is CartEntry[]{
 return Array.isArray(data)&&data.length>0&&data.length<=40&&data.every(x=>x&&typeof x.id==='string'&&x.id.length<=100&&Number.isInteger(x.quantity)&&x.quantity>=1&&x.quantity<=10)&&new Set(data.map(x=>x.id)).size===data.length;
}
export function validDelivery(d:unknown):d is DeliveryInput{
 if(!d||typeof d!=='object')return false;
 const v=d as Record<string,unknown>;
 return typeof v.name==='string'&&v.name.trim().length>=2&&v.name.length<=100&&typeof v.phone==='string'&&/^[+0-9\s-]{8,18}$/.test(v.phone)&&typeof v.email==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)&&typeof v.address==='string'&&v.address.trim().length>=10&&v.address.length<=500&&(v.area==='dhaka'||v.area==='outside');
}
