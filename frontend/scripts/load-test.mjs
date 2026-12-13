// Conservative, local-only performance smoke test. Not a Facebook-scale proof.
const target=new URL(process.env.TEST_URL||'http://127.0.0.1:3000/api/health');
if(!['127.0.0.1','localhost'].includes(target.hostname)){console.error('Safety: only test your own local server.');process.exit(1);}
const count=Math.min(500,Math.max(1,Number(process.env.REQUESTS||100))),concurrency=Math.min(20,Math.max(1,Number(process.env.CONCURRENCY||5)));
const results=[];let next=0;const started=performance.now();
await Promise.all(Array.from({length:concurrency},async()=>{while(next<count){next++;const t=performance.now();try{const r=await fetch(target,{cache:'no-store',signal:AbortSignal.timeout(5000)});results.push({ms:performance.now()-t,ok:r.ok});}catch{results.push({ms:performance.now()-t,ok:false});}}}));
const ms=performance.now()-started;const sorted=results.map(r=>r.ms).sort((a,b)=>a-b);console.log(JSON.stringify({requests:results.length,success:results.filter(r=>r.ok).length,failed:results.filter(r=>!r.ok).length,rps:+(results.length*1000/ms).toFixed(1),p50_ms:+sorted[Math.floor(sorted.length*.5)].toFixed(1),p95_ms:+sorted[Math.floor(sorted.length*.95)].toFixed(1)},null,2));
