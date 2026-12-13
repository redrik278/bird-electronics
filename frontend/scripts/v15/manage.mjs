import {getDb,closeDb} from '../../src/lib/v15/db.mjs';
import {arg,requireConfirmation} from './_shared.mjs';
import {releaseReservation} from '../../src/lib/v15/orders.mjs';
const cmd=process.argv[2];
try{
 const db=await getDb();
 if(cmd==='list-products'){
  const rows=await db`SELECT id,brand,model,title,price_bdt,stock_available,active,image_rights_verified,warranty_verified,supplier_verified FROM v15_products ORDER BY brand,title LIMIT 100`;
  console.table(rows);
 }else if(cmd==='approve'){
  requireConfirmation();const id=String(arg('id')||''),price=Number(arg('price')),stock=Number(arg('stock'));
  if(!/^[a-f0-9]{32}$/.test(id)||!Number.isSafeInteger(price)||price<=0||!Number.isSafeInteger(stock)||stock<=0||stock>100000)throw new Error('Approve requires valid --id --price --stock');
  if(!['--supplier-verified','--warranty-verified','--image-rights-verified'].every(x=>process.argv.includes(x)))throw new Error('All three supplier/warranty/image-rights flags are required');
  await db.begin(async tx=>{
   const q=await tx`UPDATE v15_products SET price_bdt=${price},stock_available=${stock},supplier_verified=TRUE,warranty_verified=TRUE,image_rights_verified=TRUE,active=TRUE,verified_at=NOW(),updated_at=NOW() WHERE id=${id} RETURNING id`;
   if(!q.length)throw new Error('Product not found');
   await tx`INSERT INTO v15_audit(actor,action,subject,detail) VALUES('local-operator','approve',${id},${JSON.stringify({price,stock})}::jsonb)`;
  });
  console.log('Approved product for Bird sales:',id);
 }else if(cmd==='unpublish'){
  requireConfirmation();const id=String(arg('id')||'');if(!/^[a-f0-9]{32}$/.test(id))throw new Error('Invalid ID');
  await db`UPDATE v15_products SET active=FALSE,updated_at=NOW() WHERE id=${id}`;
  console.log('Product unpublished:',id);
 }else if(cmd==='list-orders'){
  const rows=await db`SELECT id,created_at,status,payment_method,payment_status,total_bdt FROM v15_orders ORDER BY created_at DESC LIMIT 100`;
  console.table(rows); // Never prints PII by default.
 }else if(cmd==='order-status'){
  requireConfirmation();const id=String(arg('id')||''),status=String(arg('status')||'');
  if(!/^[a-f0-9-]{36}$/i.test(id)||!['shipped','delivered'].includes(status))throw new Error('Requires valid --id and --status shipped|delivered');
  await db.begin(async tx=>{
   const rows=await tx`SELECT id,status,payment_status FROM v15_orders WHERE id=${id} FOR UPDATE`;
   if(!rows.length)throw new Error('Order missing');
   const from=rows[0].status;
   if(status==='shipped'&&!['pending_cod','confirmed'].includes(from))throw new Error('Only confirmed or COD orders can ship');
   if(status==='delivered'&&from!=='shipped')throw new Error('Only shipped orders can be delivered');
   await tx`UPDATE v15_orders SET status=${status},updated_at=NOW() WHERE id=${id}`;
   await tx`INSERT INTO v15_audit(actor,action,subject,detail) VALUES('local-operator',${status},${id},${JSON.stringify({previous:from})}::jsonb)`;
  });
  console.log('Order status changed to',status);
 }else if(cmd==='cancel-unpaid'){
  requireConfirmation();const id=String(arg('id')||'');if(!/^[a-f0-9-]{36}$/i.test(id))throw new Error('Invalid order ID');
  await releaseReservation(db,id,'cancelled');console.log('Unpaid order cancelled if eligible; stock released idempotently');
 }else throw new Error('Commands: list-products | approve --id ... --price ... --stock ... --supplier-verified --warranty-verified --image-rights-verified --yes | unpublish --id ... --yes | list-orders | order-status --id ... --status shipped|delivered --yes | cancel-unpaid --id ... --yes');
}catch(e){console.error('V15 manage:',e.message);process.exitCode=1;}finally{await closeDb();}
