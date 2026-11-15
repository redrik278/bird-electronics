// Pure, side-effect-free ecommerce validation rules. BDT amounts are integer taka.
export const TARGET_BRANDS_EXCLUDED = new Set(['singer','rangs','rangs electronics','rangs electronics ltd']);
export const CHECKOUT_METHODS = new Set(['cod','ssl','manual_bkash','manual_nagad']);
export const ORDER_REGIONS = new Set(['dhaka','outside']);
export function slugify(value) { return String(value||'').normalize('NFKC').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,120); }
export function normalBrand(value) { return String(value||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase(); }
export function researchKey(row) {
 const brand=normalBrand(row.brand); const model=String(row.model||row.modelNumber||row.model_number||'').trim().toLowerCase().replace(/\s+/g,' ');
 const category=slugify(row.category||'');
 if(!brand || !model || !category || TARGET_BRANDS_EXCLUDED.has(brand))return null;
 return `${brand}|${model}|${category}`;
}
export function integerTaka(n, min=0, max=10_000_000) {
 if(!Number.isSafeInteger(n) || n<min || n>max)throw new Error('Invalid BDT integer amount');
 return n;
}
export function shippingFee(region, fees) {
 if(!ORDER_REGIONS.has(region))throw new Error('Invalid Bangladesh delivery region');
 const cost= region==='dhaka'?fees.dhaka:fees.outside;
 return integerTaka(cost,0,100_000);
}
export function validateCustomer(data) {
 if(typeof data!=='object'||!data)throw new Error('Missing customer');
 const name=String(data.name||'').trim();
 const email=String(data.email||'').trim().toLowerCase();
 const phone=String(data.phone||'').trim().replace(/[\s-]/g,'');
 const address=String(data.address||'').trim();
 if(name.length<2||name.length>120)throw new Error('Customer name must contain 2–120 characters');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)throw new Error('Invalid email');
 if(!/^(?:\+?88)?01[3-9]\d{8}$/.test(phone))throw new Error('Invalid Bangladesh mobile number');
 if(address.length<12||address.length>600)throw new Error('Delivery address must contain 12–600 characters');
 return {name,email,phone,address};
}
export function validateCart(data) {
 if(!data||typeof data!=='object')throw new Error('Missing cart');
 const method=String(data.method||'');
 const region=String(data.region||'');
 if(!CHECKOUT_METHODS.has(method))throw new Error('Invalid payment method');
 if(!ORDER_REGIONS.has(region))throw new Error('Invalid delivery region');
 if(!Array.isArray(data.items)||!data.items.length||data.items.length>25)throw new Error('Cart must have 1–25 distinct products');
 const uniq=new Set();
 const items=data.items.map(item=>{
  const id=String(item?.productId||''); const qty=Number(item?.quantity);
  if(!/^[a-f0-9]{32}$/.test(id)||!Number.isSafeInteger(qty)||qty<1||qty>5||uniq.has(id))throw new Error('Invalid item or duplicated product');
  uniq.add(id); return {productId:id,quantity:qty};
 });
 return {method,region,items,customer:validateCustomer(data.customer),honeypot:String(data.website||'')};
}
export function computeTotal(products,items,shipping) {
 integerTaka(shipping,0,100_000);
 let subtotal=0;
 const byId=new Map(products.map(p=>[p.id,p]));
 for(const item of items){
  const product=byId.get(item.productId);
  if(!product || !product.active || !product.image_rights_verified || !product.warranty_verified || product.stock_available<item.quantity)throw new Error('Product unavailable or insufficient verified stock');
  subtotal+=integerTaka(Number(product.price_bdt),1)*item.quantity;
  if(subtotal>50_000_000)throw new Error('Order exceeds maximum allowed amount');
 }
 return {subtotal,shipping,total:subtotal+shipping};
}
export function validatedGatewayPayment(order,payment){
 const success=['VALID','VALIDATED'].includes(String(payment.status||'').toUpperCase());
 const transactionMatches=String(payment.tran_id||'')===String(order.gateway_tran_id||'');
 const amount=Number(payment.amount); const expected=Number(order.total_bdt);
 const amountMatches=Number.isFinite(amount)&&Number.isSafeInteger(Math.round(amount*100))&&Math.round(amount*100)===Math.round(expected*100);
 const currencyMatches=String(payment.currency||'').toUpperCase()==='BDT';
 const risky=String(payment.risk_level||'0')==='1';
 return {verified:success&&transactionMatches&&amountMatches&&currencyMatches&&!risky,success,transactionMatches,amountMatches,currencyMatches,risky};
}
