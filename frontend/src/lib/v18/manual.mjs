// Bird Electronics v18: no automatic wallet charge, no simulated provider confirmation.
const validReceiver = value => /^01[3-9]\d{8}$/.test(String(value||''));
const configs={
 manual_bkash:{flag:'V18_ENABLE_MANUAL_BKASH',verified:'V18_BKASH_RECEIVER_APPROVED',receiver:'V18_BKASH_RECEIVER',label:'bKash (manual business payment)'},
 manual_nagad:{flag:'V18_ENABLE_MANUAL_NAGAD',verified:'V18_NAGAD_RECEIVER_APPROVED',receiver:'V18_NAGAD_RECEIVER',label:'Nagad (manual business payment)'}
};
export const isManualMethod = method => Object.hasOwn(configs,String(method));
export function getManualDestination(method,env=process.env){
 const cfg=configs[method];
 if(!cfg || env[cfg.flag]!=='true'||env[cfg.verified]!=='true'||!validReceiver(env[cfg.receiver]))throw new Error('Manual payment method is not approved or configured');
 return {method,receiver:env[cfg.receiver],label:cfg.label};
}
export function enabledPaymentOptions(env=process.env){
 const globalReady=env.V15_ENABLE_ORDERS==='true'&&/^(0|[1-9]\d{0,5})$/.test(String(env.V15_SHIPPING_DHAKA_BDT||''))&&/^(0|[1-9]\d{0,5})$/.test(String(env.V15_SHIPPING_OUTSIDE_BDT||''))&&/^.{32,}$/.test(String(env.V15_HASH_SECRET||''))&&!!env.DATABASE_URL;
 const methods=[{id:'cod',label:'Cash on delivery',enabled:globalReady&&env.V15_ENABLE_COD==='true'}];
 for(const [id,cfg] of Object.entries(configs)){
  let enabled=false;
  if(globalReady){try{getManualDestination(id,env);enabled=true;}catch{}}
  methods.push({id,label:cfg.label,enabled});
 }
 // Gateway deliberately excluded from this low-cost activation package.
 return methods;
}
export function normalizeTransactionReference(input){
 const value=String(input||'').trim().toUpperCase();
 if(!/^[A-Z0-9]{6,32}$/.test(value))throw new Error('Invalid transaction reference');
 return value;
}
export function validateSenderLast4(input){
 const text=String(input||'').trim();
 if(text && !/^\d{4}$/.test(text))throw new Error('Invalid sender last four digits');
 return text||null;
}
export function checkClaimEligibility(order,now=new Date()){
 if(!order||!isManualMethod(order.payment_method)||order.status!=='awaiting_payment'||order.payment_status!=='unpaid')throw new Error('Order is not awaiting a manual payment claim');
 if(order.expires_at && new Date(order.expires_at).getTime()<=new Date(now).getTime())throw new Error('Payment claim window has expired');
 return true;
}
