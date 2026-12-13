import {NextRequest,NextResponse} from 'next/server';
import {randomUUID} from 'node:crypto';
import {db,databaseEnabled} from '@/lib/db';
import {sessionFor,sameOrigin} from '@/lib/auth';
import {validCart,validDelivery,shippingFee,shippingConfigured} from '@/lib/store';
import {gatewayReady,startPayment} from '@/lib/payments';
export async function GET(req:NextRequest){
 if(!databaseEnabled())return NextResponse.json({orders:[]},{status:503});try{const me=await sessionFor(req);if(!me)return NextResponse.json({error:'Unauthorized'},{status:401});const orders=await db()`SELECT id::text,total_bdt,status,created_at FROM orders WHERE user_id=${me.id}::uuid ORDER BY created_at DESC LIMIT 50`;return NextResponse.json({orders},{headers:{'Cache-Control':'private, no-store'}});}catch{return NextResponse.json({error:'Unable to fetch orders'},{status:500});}
}
export async function POST(req:NextRequest){
 if(!sameOrigin(req))return NextResponse.json({error:'Invalid origin'},{status:403});
 if(!databaseEnabled())return NextResponse.json({error:'Checkout is not available until verified Bird Electronics inventory is configured.'},{status:503});
 if(!shippingConfigured())return NextResponse.json({error:'Checkout requires approved delivery charges. Contact Bird Electronics.'},{status:503});
 try{const me=await sessionFor(req);if(!me)return NextResponse.json({error:'Please sign in before placing an order.'},{status:401});
 const body=await req.json();const items=body.items as unknown,delivery=body.delivery as unknown;
 if(!validCart(items)||!validDelivery(delivery))return NextResponse.json({error:'Check your cart and delivery details.'},{status:400});
 const payment=body.paymentMethod==='sslcommerz'?'sslcommerz':body.paymentMethod==='cod'?'cod':null;
 if(!payment)return NextResponse.json({error:'Invalid payment method'},{status:400});
 if(payment==='sslcommerz'&&!gatewayReady())return NextResponse.json({error:'Online payment is not configured yet. Choose cash on delivery.'},{status:503});
 const orderId=randomUUID();const result=await db().begin(async tx=>{
 let subtotal=0;const lines:{id:string;price:number;title:string;quantity:number}[]=[];
 for(const item of items){if(!/^[0-9a-f-]{36}$/i.test(item.id))throw new Error('Invalid product. Please refresh your cart.');
 const rows=await tx`SELECT id::text,title,price_bdt,stock FROM products WHERE id=${item.id}::uuid AND active=true FOR UPDATE`;
 const p=rows[0];if(!p||Number(p.stock)<item.quantity)throw new Error(`An item is unavailable or has insufficient stock.`);
 subtotal+=Number(p.price_bdt)*item.quantity;lines.push({id:item.id,title:String(p.title),price:Number(p.price_bdt),quantity:item.quantity});
 await tx`UPDATE products SET stock=stock-${item.quantity},updated_at=NOW() WHERE id=${item.id}::uuid`;
 }
 const fee=shippingFee(delivery.area),total=subtotal+fee;
 await tx`INSERT INTO orders(id,user_id,subtotal_bdt,shipping_bdt,total_bdt,shipping_name,shipping_email,shipping_phone,shipping_address,shipping_area,payment_method,status,reservation_expires_at)
 VALUES(${orderId}::uuid,${me.id}::uuid,${subtotal},${fee},${total},${delivery.name},${delivery.email},${delivery.phone},${delivery.address},${delivery.area},${payment},${payment==='cod'?'pending':'pending_payment'},${payment==='cod'?null:new Date(Date.now()+20*60000).toISOString()}::timestamptz)`;
 for(const item of lines){await tx`INSERT INTO order_items(order_id,product_id,product_title,unit_price_bdt,quantity) VALUES(${orderId}::uuid,${item.id}::uuid,${item.title},${item.price},${item.quantity})`;}
 return {total};
 });
 if(payment==='sslcommerz'){
 try{const url=await startPayment({id:orderId,total:result.total,name:delivery.name,phone:delivery.phone,email:delivery.email,address:delivery.address});return NextResponse.json({orderId,paymentUrl:url},{status:201});}
 catch(err){console.error('Payment session could not start',err instanceof Error?err.message:'unknown');
 await db().begin(async tx=>{const row=await tx`SELECT status FROM orders WHERE id=${orderId}::uuid FOR UPDATE`;if(row[0]?.status==='pending_payment'){await tx`UPDATE orders SET status='cancelled' WHERE id=${orderId}::uuid`;await tx`UPDATE products p SET stock=p.stock+oi.quantity FROM order_items oi WHERE oi.order_id=${orderId}::uuid AND p.id=oi.product_id`;}});
 return NextResponse.json({error:'Payment service unavailable. No payment was taken. Please try again.'},{status:503});}
 }
 return NextResponse.json({orderId,status:'pending'},{status:201});
 }catch(err){console.error('Order error',err instanceof Error?err.message:'unknown');const message=err instanceof Error&&/Invalid product|unavailable|insufficient/.test(err.message)?err.message:'Unable to place order. Please try again.';return NextResponse.json({error:message},{status:400});}
}
