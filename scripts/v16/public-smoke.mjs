// Use against a real production Next server or a public deployment. Does not send orders or payments.
const base=process.argv[2];if(!base)throw new Error('Usage: node scripts/v16/public-smoke.mjs https://YOUR-DEPLOYMENT');
const origin=new URL(base);if(!['http:','https:'].includes(origin.protocol))throw new Error('HTTP(S) URL required');
const expected = [
  ['/',200,/(BIRD|Bird Electronics)/],
  ['/shop',200,/(BIRD|Bird Electronics)/],
  ['/api/v16/status',200,/"commerceEnabled":false/],
  ['/api/products',503,/PRELAUNCH_ONLY/],
  ['/api/v15/orders',503,/PRELAUNCH_ONLY/],
  ['/robots.txt',200,/Disallow: \/|Disallow:\//],
  ['/sitemap.xml',404,/Not found/],
];
let failed=0;
for(const [route,status,pattern] of expected){
 const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),13000);
 try{const response=await fetch(new URL(route,origin),{redirect:'follow',cache:'no-store',signal:ctrl.signal});const data=await response.text();const pass=response.status===status&&pattern.test(data);if(!pass)failed++;
  console.log(`${pass?'PASS':'FAIL'} ${route}: HTTP ${response.status}, expected ${status}`);
 }catch(e){failed++;console.error(`FAIL ${route}: ${e.message}`)}finally{clearTimeout(timer)}
}
if(failed)process.exitCode=1;else console.log('PUBLIC SAFE-LAUNCH SMOKE PASSED; no live order/payment APIs exposed');
