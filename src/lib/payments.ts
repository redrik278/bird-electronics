/** SSLCOMMERZ hosted checkout. Never marks payments successful from a browser redirect alone. */
const sandbox='https://sandbox.sslcommerz.com';
const live='https://securepay.sslcommerz.com';
const base=()=>process.env.SSL_MODE==='live'?live:sandbox;
function credentials(){const id=process.env.SSL_STORE_ID,secret=process.env.SSL_STORE_PASSWORD;if(!id||!secret)throw new Error('SSLCOMMERZ credentials missing.');return {id,secret};}
export const gatewayReady=()=>Boolean(process.env.SSL_STORE_ID&&process.env.SSL_STORE_PASSWORD&&process.env.NEXT_PUBLIC_SITE_URL?.startsWith('https://'));
export type GatewayOrder={id:string;total:number;name:string;phone:string;email:string;address:string};
export async function startPayment(order:GatewayOrder){
 const {id,secret}=credentials();const site=process.env.NEXT_PUBLIC_SITE_URL;if(!site?.startsWith('https://'))throw new Error('Public HTTPS site URL required for payment gateway.');
 const form=new URLSearchParams({store_id:id,store_passwd:secret,total_amount:order.total.toFixed(2),currency:'BDT',tran_id:order.id,success_url:site+'/api/payments/ssl/callback',fail_url:site+'/api/payments/ssl/callback',cancel_url:site+'/api/payments/ssl/callback',ipn_url:site+'/api/payments/ssl/ipn',cus_name:order.name,cus_email:order.email,cus_add1:order.address,cus_city:'Bangladesh',cus_postcode:'0000',cus_country:'Bangladesh',cus_phone:order.phone,shipping_method:'Courier',product_name:'Electronics order',product_category:'Electronics',product_profile:'general',ship_name:order.name,ship_add1:order.address,ship_city:'Bangladesh',ship_postcode:'0000',ship_country:'Bangladesh'});
 const res=await fetch(base()+'/gwprocess/v4/api.php',{method:'POST',body:form,signal:AbortSignal.timeout(15000),cache:'no-store'});if(!res.ok)throw new Error('Payment service unavailable');const data=await res.json();const url=String(data.GatewayPageURL||'');if(!url.startsWith('https://'))throw new Error('Payment session creation failed');return url;
}
export async function validatePayment(valId:string){
 const {id,secret}=credentials();const url=new URL(base()+'/validator/api/validationserverAPI.php');url.searchParams.set('val_id',valId);url.searchParams.set('store_id',id);url.searchParams.set('store_passwd',secret);url.searchParams.set('v','1');url.searchParams.set('format','json');
 const res=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!res.ok)throw new Error('Gateway validation failed');return await res.json() as {status?:string;tran_id?:string;amount?:string;currency?:string;currency_type?:string;risk_level?:string|number;val_id?:string};
}
