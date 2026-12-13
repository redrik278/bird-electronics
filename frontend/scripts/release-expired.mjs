import postgres from 'postgres';
if(!process.env.DATABASE_URL){console.error('DATABASE_URL required');process.exit(1);}
const sql=postgres(process.env.DATABASE_URL,{max:2});
try{let released=0;for(let batch=0;batch<50;batch++){
 const n=await sql.begin(async tx=>{const orders=await tx`SELECT id::text FROM orders WHERE status='pending_payment' AND reservation_expires_at<NOW() ORDER BY reservation_expires_at ASC FOR UPDATE SKIP LOCKED LIMIT 30`;for(const o of orders){await tx`UPDATE products p SET stock=p.stock+oi.quantity FROM order_items oi WHERE oi.order_id=${String(o.id)}::uuid AND p.id=oi.product_id`;await tx`UPDATE orders SET status='cancelled',updated_at=NOW() WHERE id=${String(o.id)}::uuid`;}return orders.length;});released+=n;if(n<30)break;
}console.log('Expired payment reservations released:',released);}catch(e){console.error('Reservation worker failed:',e instanceof Error?e.message:'error');process.exitCode=1;}finally{await sql.end();}
