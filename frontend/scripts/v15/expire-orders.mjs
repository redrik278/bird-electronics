import './_shared.mjs';
import {getDb,closeDb} from '../../src/lib/v15/db.mjs';
import {releaseReservation} from '../../src/lib/v15/orders.mjs';
try{
 const db=await getDb();
 const rows=await db`SELECT id FROM v15_orders WHERE status='awaiting_payment' AND payment_status='unpaid' AND expires_at<NOW() LIMIT 300`;
 for(const order of rows){await releaseReservation(db,order.id,'expired');}
 console.log('V15 expired reservations processed:',rows.length);
}catch(e){console.error('V15 expiry:',e.message);process.exitCode=1;}finally{await closeDb();}
