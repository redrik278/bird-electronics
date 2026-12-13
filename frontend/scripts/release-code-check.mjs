#!/usr/bin/env node
/** Offline structural checks. Real Next.js build and lint run separately in installer. */
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const root=process.argv[2]||process.cwd();
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const checks=[
 ['interactive showroom present',()=>assert.match(read('src/app/page.tsx'),/<ShopBySpace\/>/)],
 ['showroom accessible labels',()=>assert.match(read('src/components/shop-by-space.tsx'),/role="tablist"/)],
 ['showroom customer navigation',()=>assert.match(read('src/components/shop-by-space.tsx'),/\/category\//)],
 ['mobile filter available',()=>assert.match(read('src/components/catalog-grid.tsx'),/mobile-filter-toggle/)],
 ['category switch clears brand',()=>assert.match(read('src/components/catalog-grid.tsx'),/setCategory\(c\.slug\);setBrand\(''\)/)],
 ['live brands available',()=>assert.match(read('src/app/api/products/brands/route.ts'),/await getCatalogBrands/)],
 ['public catalog allowlist',()=>{assert.match(read('src/lib/catalog.ts'),/function toPublicResearch\(record:Product\)/);assert.doesNotMatch(read('src/lib/catalog.ts'),/\.\.\.record,price/);}],
 ['public research source link absent',()=>assert.doesNotMatch(read('src/components/product-detail.tsx'),/View research source|href=\{product\.sourceUrl\}/)],
 ['shipping gate in server checkout',()=>assert.match(read('src/app/api/orders/route.ts'),/!shippingConfigured\(\)/)],
 ['shipping gate in client checkout',()=>assert.match(read('src/components/checkout-form.tsx'),/!shippingReady/)],
 ['payment validation retained',()=>assert.match(read('src/lib/payment-confirm.ts'),/validatePayment/)],
 ['admin authorization retained',()=>assert.match(read('src/app/api/admin/products/route.ts'),/isAdmin/)],
 ['cross-origin guard retained',()=>assert.match(read('src/app/api/orders/route.ts'),/sameOrigin/)],
 ['environment example has shipping fields',()=>assert.match(read('.env.example'),/NEXT_PUBLIC_SHIPPING_OUTSIDE_BDT=/)],
 ['source research is a separate file',()=>assert.ok(!read('src/lib/catalog.ts').includes('stock:50,featured:true,catalogStatus'))],
];
let failures=0;
for(const [label,run] of checks){try{run();console.log('PASS',label);}catch(e){failures++;console.error('FAIL',label,e.message);}}
if(failures)process.exit(1);
console.log('RELEASE STRUCTURAL CHECKS PASSED:',checks.length);
