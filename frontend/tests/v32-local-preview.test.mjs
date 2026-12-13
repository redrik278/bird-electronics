import test from 'node:test';
import assert from 'node:assert/strict';
import {canPreviewLocally} from '../src/lib/v32/local-preview.mjs';

const base = {production:true,enabled:'true',hostname:'127.0.0.1',hostHeader:'127.0.0.1:3000'};

test('serves the real storefront and local read APIs for a loopback-only opt-in preview', () => {
  for(const pathname of ['/', '/shop', '/guides', '/category/televisions', '/api/v15/products', '/api/v18/options']){
    assert.equal(canPreviewLocally({...base,pathname,method:'GET'}),true,pathname);
  }
});
test('allows the read-only cart selection resolver', () => {
  assert.equal(canPreviewLocally({...base,pathname:'/api/v24/checkout-selection',method:'POST'}),true);
});
test('does not enable order creation, payment claims, or admin updates', () => {
  for(const pathname of ['/api/v15/orders','/api/v18/claim','/api/admin/verified-inventory','/api/orders']){
    assert.equal(canPreviewLocally({...base,pathname,method:'POST'}),false,pathname);
  }
  assert.equal(canPreviewLocally({...base,pathname:'/api/v15/products',method:'PATCH'}),false);
});
test('never exposes the storefront on a LAN or public hostname', () => {
  assert.equal(canPreviewLocally({...base,hostname:'192.168.0.201',hostHeader:'192.168.0.201:3000'}),false);
  assert.equal(canPreviewLocally({...base,hostHeader:'192.168.0.201:3000'}),false);
  assert.equal(canPreviewLocally({...base,hostname:'bird.example.com',hostHeader:'bird.example.com'}),false);
});
test('disabled by default and never active in development', () => {
  assert.equal(canPreviewLocally({...base,enabled:''}),false);
  assert.equal(canPreviewLocally({...base,enabled:'false'}),false);
  assert.equal(canPreviewLocally({...base,production:false}),false);
});
test('preserves public launch, robots and sitemap policies', () => {
  for(const pathname of ['/launch','/robots.txt','/sitemap.xml','/sitemap/products.xml']) {
    assert.equal(canPreviewLocally({...base,pathname}),false,pathname);
  }
});
test('does not match port variations or unknown hosts', () => {
  assert.equal(canPreviewLocally({...base,hostHeader:'127.0.0.1:3001'}),false);
  assert.equal(canPreviewLocally({...base,hostname:'localhost',hostHeader:'localhost:3000'}),true);
});
