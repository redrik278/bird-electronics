import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd();
const checks=[
 ['Next.js 16 project present',fs.existsSync('node_modules/next/package.json')],
 ['Public prelaunch page installed',fs.existsSync('src/app/launch/page.jsx')],
 ['Production commerce/API gate installed',fs.existsSync('src/proxy.js')],
 ['Manual-onboarding instructions installed',fs.existsSync('docs/V16-MANUAL-AFTER-LAUNCH.md')],
 ['Ready-to-use Vercel deployment helper installed',fs.existsSync('scripts/v16/PUBLISH_BIRD_V16.ps1')],
 ['v15 operations preserved',fs.existsSync('src/lib/v15/orders.mjs')],
 ];
const prior=path.join(root,'research/catalog/v15-production-readiness.json');
let commerce=null;if(fs.existsSync(prior)){try{const j=JSON.parse(fs.readFileSync(prior,'utf8'));commerce={passed:j.passed,total:j.total,ready:j.ready}}catch{}}
const result={createdAt:new Date().toISOString(),release:'Bird Electronics v16 public prelaunch',status:checks.every(x=>x[1])?'LOCAL_SOURCE_READY':'NEEDS_FIX',publicLaunchChecks:checks.map(([check,pass])=>({check,pass})),externalDeploymentVerified:false,domainVerified:false,commerceLive:false,commerceReadinessFromPreviousAudit:commerce,manualApprovalsPending:['prices','inventory','delivery','product image permissions','payment merchant configuration','hosting/account/domain verification','live transaction tests']};
const output=path.join(root,'research/catalog/v16-launch-audit.json');fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');
console.log('BIRD V16 LOCAL LAUNCH AUDIT',JSON.stringify({status:result.status,passed:checks.filter(x=>x[1]).length,total:checks.length,externalDeploymentVerified:false,commerceLive:false,report:output}));
if(result.status!=='LOCAL_SOURCE_READY')process.exitCode=1;
