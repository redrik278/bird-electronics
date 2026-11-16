import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shouldForwardStorefront} from '../src/lib/v43/production-access.mjs';
const live='bird-electronics-bd-preview.netlify.app';
const allowed=(pathname,method='GET',hostname=live,production=true)=>shouldForwardStorefront({pathname,method,hostname,production,publicUrl:'https://bird-electronics-bd-preview.netlify.app'});
test('customer product details and live catalog are accessible',()=>{
 for(const url of ['/','/shop','/product/haier-es30h-ck3-bd-30l-horizontal-water-heater','/category/televisions','/uploads/bird-products/img.webp','/api/products','/api/v18/options','/api/ready'])assert.equal(allowed(url),true,url);
});
test('checkout and approved manual claim handlers can receive requests',()=>{
 for(const url of ['/api/v24/checkout-selection','/api/v15/orders','/api/v18/claim','/api/auth/login','/api/auth/register','/api/auth/logout','/api/admin/v35/upload','/api/v15/payments/ssl/ipn'])assert.equal(allowed(url,'POST'),true,url);
});
test('unknown or unsafe API and public mutations remain blocked',()=>{
 for(const url of ['/api/unknown','/api/ready','/api/v18/options','/shop','/product/id'])assert.equal(allowed(url,'POST'),false,url);
 assert.equal(allowed('/api/products','PATCH'),false);
 assert.equal(allowed('/launch'),false);
 assert.equal(allowed('/robots.txt'),false);
 assert.equal(allowed('/sitemap.xml'),false);
});
test('do not open commerce routes on unrelated hosts or in nonproduction',()=>{
 assert.equal(allowed('/api/v15/orders','POST','attacker.example'),false);
 assert.equal(allowed('/shop','GET','localhost',false),false);
 assert.equal(allowed('/api/v15/orders','PUT','attacker.example'),false);
});
test('readiness and payments remain checked by route handlers',()=>{
 const orders=readFileSync(new URL('../src/lib/v15/orders.mjs',import.meta.url),'utf8');
 const manual=readFileSync(new URL('../src/lib/v18/manual.mjs',import.meta.url),'utf8');
 const security=readFileSync(new URL('../src/lib/v15/security.mjs',import.meta.url),'utf8');
 assert.match(orders,/V15_ENABLE_ORDERS/);assert.match(orders,/V15_ENABLE_COD/);
 assert.match(manual,/RECEIVER_APPROVED/);assert.match(manual,/validReceiver/);
 assert.match(security,/requireSameOrigin/);
});
test('product link uses a fresh document request on the Netlify release',()=>{
 const file=readFileSync(new URL('../src/components/product-card.tsx',import.meta.url),'utf8');
 assert.match(file,/<a href=\{'\/product\/'\+product\.slug\}/);
 const page=readFileSync(new URL('../src/app/product/[slug]/page.tsx',import.meta.url),'utf8');
 assert.match(page,/getCachedProduct/);assert.match(page,/product\.specs\|\|\{\}/);
});
