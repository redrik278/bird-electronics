import {getDb,closeDb} from '../../src/lib/v15/db.mjs';
const db=await getDb();
try{
 const [x]=await db`SELECT
   (SELECT COUNT(*)::int FROM users WHERE role='admin' AND active=TRUE) AS admins,
   (SELECT COUNT(*)::int FROM v15_products) AS products,
   (SELECT COUNT(*)::int FROM v15_orders) AS orders,
   (SELECT COUNT(*)::int FROM v18_manual_claims WHERE status='pending') AS pending_claims,
   to_regclass('public.v34_storefront_settings') IS NOT NULL AS settings_table`;
 console.log('=== BIRD ADMIN CONTROL CENTER v34 ===');
 console.log('Active administrator accounts:',x.admins);
 console.log('Verified catalog rows:',x.products);
 console.log('Checkout orders:',x.orders);
 console.log('Unreviewed manual claims:',x.pending_claims);
 console.log('Content settings table:',x.settings_table?'READY':'MISSING');
 if(!x.admins)console.log('Admin login: CREATE YOUR FIRST ACCOUNT using Create-Bird-Admin.ps1');
}catch(e){console.error('Admin status check unavailable:',e.message);process.exitCode=1;}finally{await closeDb();}
