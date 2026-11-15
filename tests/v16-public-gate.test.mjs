import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyV16} from '../src/lib/v16/public-gate.mjs';
const p=(pathname,method='GET',production=true)=>classifyV16({pathname,method,production});
test('local development unaffected',()=>{for(const u of ['/','/api/orders','/admin','/checkout','/v15-checkout'])assert.equal(p(u,'POST',false),'continue')});
test('production root and research pages only render the launch page',()=>{for(const u of ['/','/shop','/category/air-conditioner','/product/abc','/admin','/checkout','/v15-checkout','/account'])assert.equal(p(u),'launch')});
test('all production APIs fail closed, including old and new commerce paths',()=>{for(const u of ['/api/orders','/api/v15/orders','/api/v15/products','/api/products','/api/admin/orders','/api/auth/login'])assert.equal(p(u),'block')});
test('mutation methods cannot leak through page paths',()=>{for(const method of ['POST','PUT','PATCH','DELETE','OPTIONS'])assert.equal(p('/checkout',method),'block')});
test('only branded launch and public safety status are available',()=>{assert.equal(p('/launch'),'continue');assert.equal(p('/api/v16/status'),'continue');assert.equal(p('/api/v16/status','POST'),'block')});
test('static Next chunks load, but research files and images are not served',()=>{assert.equal(p('/_next/static/chunks/foo.js'),'continue');assert.equal(p('/_next/image?url=x'),'continue');assert.equal(p('/_next/data/site-id/shop.json'),'not_found');for(const path of ['/research/catalog/products.json','/brand-logos/oraimo.svg','/data.csv','/secrets.env','/foo.png'])assert.equal(p(path),'not_found')});
test('search discovery is blocked before rights and catalog checks',()=>{assert.equal(p('/robots.txt'),'robots');assert.equal(p('/sitemap.xml'),'not_found')});

test('launch JSX uses HTML-escaped text apostrophes',async()=>{const {readFileSync}=await import('node:fs');const {fileURLToPath}=await import('node:url');const {resolve,dirname}=await import('node:path');const current=dirname(fileURLToPath(import.meta.url));const jsx=readFileSync(resolve(current,'../src/app/launch/page.jsx'),'utf8');assert.ok(jsx.includes('WHAT WE&apos;RE PREPARING'));assert.ok(!jsx.includes("WHAT WE'RE PREPARING"))});
