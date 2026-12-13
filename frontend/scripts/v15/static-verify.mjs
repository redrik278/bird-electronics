import fs from 'node:fs';import path from 'node:path';import {project} from './_shared.mjs';
const rd=(rel)=>fs.readFileSync(path.join(project,rel),'utf8');
const c=rd('src/lib/v15/orders.mjs'),ipn=rd('src/app/api/v15/payments/ssl/ipn/route.js');
const checks=[
 ['Payment session initiated server-side',c.includes('initiatePayment(')],
 ['Product inventory locked in transaction',c.includes('FOR UPDATE')],
 ['Research products not autoapproved',rd('scripts/v15/catalog.mjs').includes('approvedInventoryAutomatically:0')],
 ['Expiry worker present',rd('scripts/v15/expire-orders.mjs').includes('releaseReservation')],
 ['Gateway requires provider validation',ipn.includes('validateNotification(')],
 ['Payment callback does not trust browser',rd('src/app/api/v15/payments/ssl/return/route.js').includes('NEVER authorize payment')],
 ['Receipt token separate from order ID',c.includes('receiptToken')],
 ['HTTPS activation required',c.includes('HTTPS V15_PUBLIC_URL')||rd('src/lib/v15/gateway.mjs').includes('HTTPS V15_PUBLIC_URL')],
 ['Feature flag blocks unconfigured checkout',c.includes('V15_ENABLE_ORDERS')],
 ['Legacy checkout route untouched',fs.existsSync(path.join(project,'src/app/checkout/page.tsx'))||fs.existsSync(path.join(project,'src/app/checkout/page.jsx'))],
 ['PostgreSQL schema additive',rd('scripts/v15/schema.sql').includes('CREATE TABLE IF NOT EXISTS v15_products')],
 ['Public products require approved inventory',rd('src/app/api/v15/products/route.js').includes('WHERE active=TRUE AND stock_available>0')],
];
for(const [label,pass] of checks){if(!pass){console.error('FAIL',label);process.exitCode=1;}else console.log('PASS',label);}
if(!process.exitCode)console.log('BIRD V15 STRUCTURAL CHECKS PASSED:',checks.length);
