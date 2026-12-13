import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=process.env.BIRD_TEST_ROOT || process.cwd();
const read=rel=>fs.readFileSync(path.join(root,rel),'utf8');
test('v18.2 layout uses a hydration-safe React footer enhancement',()=>{
 const src=read('src/app/layout.tsx');
 assert.match(src,/import BirdFooterEnhancements from/);
 assert.equal((src.match(/<BirdFooterEnhancements\s*\/>/g)||[]).length,1);
 assert.ok(!src.includes('id="bird-v17-footer-address"'));
 assert.match(src,/strategy="lazyOnload"/);
});
test('footer enhancement places address directly after the serving-area row',()=>{
 const src=read('src/components/bird-v18-2-footer.tsx');
 assert.match(src,/Serving homes across Bangladesh/);
 assert.match(src,/insertAdjacentElement\('afterend', host\)/);
 assert.match(src,/createPortal/);
 assert.match(src,/455 DIT Road, TV Center/);
 assert.match(src,/href="\/payments"/);
});
test('checkout shows all three methods while locking inactive methods',()=>{
 const src=read('src/app/v15-checkout/page.jsx');
 for(const item of ['Cash on Delivery','manual_bkash','manual_nagad','bird-v182-method-grid']) assert.ok(src.includes(item));
 assert.ok(src.includes('disabled={!option.enabled}'));
 assert.ok(src.includes('!methods.some(x=>x.id===method)'));
});
test('payment info page uses live status, never claims activation from a customer reference',()=>{
 const src=read('src/components/bird-v18-2-payment-status.tsx');
 assert.match(src,/fetch\('\/api\/v18\/options'/);
 assert.match(src,/Not yet enabled/);
 assert.match(src,/SSLCOMMERZ and online card processing are deferred/);
 assert.ok(!src.includes('window.location.assign('));
});
test('public v16 prelaunch proxy remains present and unchanged by installer',()=>{
 const proxy=read('src/proxy.js');
 assert.match(proxy,/classifyV16/);
 assert.match(proxy,/PRELAUNCH_ONLY/);
});

test('payment status JSX escapes apostrophes in text nodes for Next ESLint',()=>{
 const source=read('src/components/bird-v18-2-payment-status.tsx');
 assert.ok(source.includes('store&apos;s payment configuration'));
 assert.ok(!source.includes("<p>Checking the store's payment configuration"));
});
