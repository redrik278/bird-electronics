import {getDb,closeDb} from '../../src/lib/v15/db.mjs';
import {enabledPaymentOptions} from '../../src/lib/v18/manual.mjs';
// All queries run within a PostgreSQL READ ONLY transaction. Never changes orders or products.
const issues=[];
function line(name,count){const n=Number(count||0);console.log(`${name}: ${n}`);}
try{
 const sql=await getDb();
 const config=enabledPaymentOptions();
 console.log('=== BIRD v37 NON-MUTATING ORDER & PAYMENT AUDIT ===');
 for(const method of config)console.log(`${method.label}: ${method.enabled?'configured':'disabled / incomplete'}`);
 await sql.begin(async tx=>{
  await tx`SET TRANSACTION READ ONLY`;
  const [stats]=await tx`SELECT COUNT(*)::int AS total,COUNT(*) FILTER(WHERE payment_status='paid')::int AS recorded_paid,COUNT(*) FILTER(WHERE status IN('awaiting_payment','manual_review','pending_cod'))::int AS pending FROM v15_orders`;
  line('Checkout orders',stats.total);line('Recorded paid',stats.recorded_paid);line('Pending payments or COD',stats.pending);
  const [count1]=await tx`SELECT COUNT(*)::int AS n FROM v15_orders o WHERE o.subtotal_bdt<>(SELECT COALESCE(SUM(i.unit_price_bdt*i.quantity),0) FROM v15_order_items i WHERE i.order_id=o.id)`;
  const [count2]=await tx`SELECT COUNT(*)::int AS n FROM v15_orders o WHERE o.payment_method IN('manual_bkash','manual_nagad') AND o.payment_status='paid' AND NOT EXISTS (SELECT 1 FROM v18_manual_claims c WHERE c.order_id=o.id AND c.status='verified')`;
  const [count3]=await tx`SELECT COUNT(*)::int AS n FROM v15_orders o WHERE o.payment_method='cod' AND o.payment_status='paid' AND NOT EXISTS (SELECT 1 FROM v18_cod_collections c WHERE c.order_id=o.id)`;
  const [count4]=await tx`SELECT COUNT(*)::int AS n FROM v15_orders o WHERE o.payment_method='ssl' AND o.payment_status='paid' AND NOT EXISTS (SELECT 1 FROM v15_payment_events e WHERE e.order_id=o.id AND e.result='verified')`;
  const [count5]=await tx`SELECT COUNT(*)::int AS n FROM v15_orders o JOIN v18_manual_claims c ON c.order_id=o.id WHERE c.status='verified' AND o.payment_status<>'paid'`;
  const [count6]=await tx`SELECT COUNT(*)::int AS n FROM v15_orders o WHERE o.status IN('cancelled','expired','payment_init_failed') AND o.payment_status='paid'`;
  const counts=[['Order lines differ from stored subtotal',count1.n],['Manual orders marked paid without verified claim',count2.n],['COD marked paid without collection record',count3.n],['SSL marked paid without verified provider event',count4.n],['Verified manual claims whose orders are not paid',count5.n],['Failed/expired/cancelled orders marked paid',count6.n]];
  for(const [label,n] of counts){line(label,n);if(Number(n)>0)issues.push(`${label}: ${n}`);}
  const [claim]=await tx`SELECT COUNT(*)::int AS n FROM v18_manual_claims WHERE status='pending'`;line('Pending wallet claims requiring human review',claim.n);
  const [cod]=await tx`SELECT COUNT(*)::int AS n FROM v15_orders WHERE payment_method='cod' AND status='delivered' AND payment_status='unpaid'`;line('Delivered COD awaiting courier remittance',cod.n);
 });
 if(issues.length){console.error('AUDIT FOUND INCONSISTENCIES. Investigate them before launch.');process.exitCode=2;}else console.log('PASS: No tested record-consistency anomalies. This does not prove gateway settlement or actual courier receipts.');
}catch(e){console.error('AUDIT UNAVAILABLE:',e instanceof Error?e.message:'Unknown database problem');process.exitCode=1;}finally{await closeDb();}
