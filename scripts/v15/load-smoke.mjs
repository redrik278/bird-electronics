// Bounded, local-only performance smoke test. Never run against third-party services.
const base=process.argv[2]||'http://127.0.0.1:3000';
const count=Math.max(1,Math.min(100,Number(process.argv[3]||30)));
const url=new URL(base);
if(!['localhost','127.0.0.1','::1'].includes(url.hostname))throw new Error('This built-in smoke test is restricted to localhost');
const samples=[],errors=[];let next=0;
async function worker(){while(next<count){next++;const start=performance.now();try{const r=await fetch(`${base}/api/v15/products`,{signal:AbortSignal.timeout(10000),cache:'no-store'});if(![200,503].includes(r.status))errors.push(`HTTP ${r.status}`);samples.push(performance.now()-start);}catch(e){errors.push(e.message)}}}
await Promise.all(Array.from({length:Math.min(5,count)},()=>worker()));
samples.sort((a,b)=>a-b);const p95=samples[Math.min(samples.length-1,Math.ceil(samples.length*.95)-1)]||0;
console.log('LOCAL PERFORMANCE SMOKE',JSON.stringify({requests:count,concurrency:5,completed:samples.length,errors:errors.length,p95Ms:Math.round(p95),note:'Not a production-scale load test; HTTP 503 is expected before merchant setup'}));
if(errors.length)process.exitCode=1;
