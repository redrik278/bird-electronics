import {validatedGatewayPayment} from './rules.mjs';
const GATEWAYS={sandbox:'https://sandbox.sslcommerz.com',live:'https://securepay.sslcommerz.com'};
function config(){
 const mode=process.env.V15_PAYMENT_ENV==='live'?'live':'sandbox';
 const base=GATEWAYS[mode];const id=process.env.SSLCOMMERZ_STORE_ID;const pass=process.env.SSLCOMMERZ_STORE_PASSWORD;
 if(!id||!pass)throw new Error('SSLCOMMERZ credentials missing');
 if(mode==='live'&&process.env.V15_ENABLE_LIVE_PAYMENTS!=='true')throw new Error('Live gateway not authorized');
 return {base,id,pass,mode};
}
async function boundedFetch(url,init){const c=new AbortController();const timer=setTimeout(()=>c.abort(),12000);try{const res=await fetch(url,{...init,signal:c.signal,cache:'no-store'});if(!res.ok)throw new Error(`Payment provider HTTP ${res.status}`);return res.json();}finally{clearTimeout(timer);}}
export async function initiatePayment(order,customer){
 const {base,id,pass}=config(); const origin=process.env.V15_PUBLIC_URL;
 if(!origin||!origin.startsWith('https://'))throw new Error('HTTPS V15_PUBLIC_URL is required for hosted payments');
 const payload=new URLSearchParams({store_id:id,store_passwd:pass,total_amount:String(order.total_bdt),currency:'BDT',tran_id:order.gateway_tran_id,
  success_url:`${origin}/api/v15/payments/ssl/return`,fail_url:`${origin}/api/v15/payments/ssl/return`,cancel_url:`${origin}/api/v15/payments/ssl/return`,ipn_url:`${origin}/api/v15/payments/ssl/ipn`,
  cus_name:customer.name,cus_email:customer.email,cus_phone:customer.phone,cus_add1:customer.address,cus_city:'Bangladesh',cus_country:'Bangladesh',shipping_method:'YES',ship_name:customer.name,ship_add1:customer.address,ship_city:'Bangladesh',ship_country:'Bangladesh',ship_postcode:'0000',product_name:'Bird Electronics order',product_category:'Electronics',product_profile:'general'});
 const result=await boundedFetch(`${base}/gwprocess/v4/api.php`,{method:'POST',body:payload,headers:{'Content-Type':'application/x-www-form-urlencoded'}});
 const redirect=String(result.GatewayPageURL||'');
 if(result.status!=='SUCCESS'||!redirect.startsWith(`${base}/`))throw new Error('Gateway returned no trusted redirect');
 return redirect;
}
export async function validateNotification(valId,order){
 const {base,id,pass}=config();
 const url=new URL(`${base}/validator/api/validationserverAPI.php`);
 url.searchParams.set('val_id',valId);url.searchParams.set('store_id',id);url.searchParams.set('store_passwd',pass);url.searchParams.set('format','json');
 const payment=await boundedFetch(url.toString(),{method:'GET'});
 return {payment,checks:validatedGatewayPayment(order,payment)};
}
