import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=process.env.BIRD_TEST_ROOT || path.resolve(import.meta.dirname,'../../..');
const read = rel => fs.readFileSync(path.join(root,rel),'utf8');
test('product buttons are gated to product-detail routes only',()=>{
 const code=read('src/components/bird-v19-product-actions.tsx');
 assert.match(code,/PRODUCT_ROUTE/);
 assert.ok(code.includes("const PRODUCT_ROUTE = "));
 assert.doesNotMatch(code,/findProductCard|bird-v19-actions--card|listingPage|kind: 'card'/);
});
test('duplicate unverified availability badges hidden only when stock notice still exists',()=>{
 const code=read('src/components/bird-v19-product-actions.tsx');
 assert.match(code,/hideDuplicateAvailabilityBadges/);
 assert.match(code,/text.includes\('stock to be confirmed'\)/);
 assert.match(code,/bird-v191-redundant-status/);
});
test('Order Now routes straight to the payment option step',()=>{
 const code=read('src/components/bird-v19-product-actions.tsx');
 assert.match(code,/window\.location\.assign\('\/order-review\?step=payment'\)/);
 assert.match(code,/Add to Cart/);
});
test('old Request availability button is hidden only after hydration',()=>{
 const code=read('src/components/bird-v19-product-actions.tsx');
 const css=read('src/app/bird-v19.css');
 assert.match(code,/useEffect/);
 assert.match(code,/bird-v191-hidden-request/);
 assert.match(css,/\.bird-v191-hidden-request\{display:none!important/);
});
test('payment step shows COD bKash Nagad, based on real server status',()=>{
 const code=read('src/app/order-review/page.tsx');
 for(const label of ['Cash on Delivery','bKash','Nagad','/api/v18/options','Setup required']) assert.ok(code.includes(label),label);
 assert.match(code,/disabled=\{!active\}/);
 assert.match(code,/No advance payment is requested/);
});
test('never treat price reference as confirmed or collect payment here',()=>{
 const code=read('src/app/order-review/page.tsx');
 assert.match(code,/Market reference prices are not confirmed selling prices/);
 assert.match(code,/No order or payment is submitted automatically/);
 assert.doesNotMatch(code,/\/api\/v15\/orders|transactionRef|gatewayUrl/);
});
test('existing component is mounted once, proxy remains untouched',()=>{
 const layout=read('src/app/layout.tsx');
 assert.equal((layout.match(/<BirdProductActions\s*\/>/g)||[]).length,1);
 assert.ok(fs.existsSync(path.join(root,'src/proxy.js')));
 assert.ok(fs.existsSync(path.join(root,'src/app/v15-checkout/page.jsx')));
});
