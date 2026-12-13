param(
  [string]$ProjectPath='G:\bird-electronics',
  [switch]$Production,
  [switch]$CommercialHostingConfirmed
)
$ErrorActionPreference='Stop'
$Root=[System.IO.Path]::GetFullPath($ProjectPath)
if(-not (Test-Path -LiteralPath (Join-Path $Root 'src\proxy.js'))){throw 'Run v16 installer first.'}
if(-not $CommercialHostingConfirmed){throw 'Select a hosting plan permitting business use and rerun with -CommercialHostingConfirmed. This script never purchases a hosting plan.'}
$CLI=Get-Command vercel.cmd -ErrorAction SilentlyContinue
if(-not $CLI){
 Write-Host 'Vercel CLI is missing. Install it once: npm.cmd install --global vercel' -ForegroundColor Yellow
 throw 'No deployment attempted. After installing the Vercel CLI, rerun this script.'
}
Push-Location $Root
try {
 $Tracked=& git.exe ls-files -- '.env.local' '.env.production.local' '.env.development.local'
 if($LASTEXITCODE -ne 0){throw 'Unable to inspect tracked environment files. No deployment attempted.'}
 if($Tracked){throw 'Refusing deployment: private environment file is tracked by Git. Remove tracked secrets before publishing.'}
 & node.exe --test 'tests/v16-public-gate.test.mjs'
 if($LASTEXITCODE -ne 0){throw 'Launch guard tests failed.'}
 & npm.cmd run build
 if($LASTEXITCODE -ne 0){throw 'Production build failed. Deployment refused.'}
 if(-not (Test-Path -LiteralPath '.vercel\project.json')){
  Write-Host 'Vercel project must be linked. Select the correct BUSINESS team/project when prompted.' -ForegroundColor Cyan
  & vercel.cmd link
  if($LASTEXITCODE -ne 0){throw 'Vercel project linking/login was not completed.'}
 }
 if($Production){
  Write-Host 'Deploying production build WITHOUT domain assignment, so it can be smoke-tested before going public.' -ForegroundColor Cyan
  $Url=(& vercel.cmd deploy --prod --skip-domain --yes | Select-Object -Last 1).Trim()
 }else{
  Write-Host 'Creating a staging/preview deployment, not changing public domain.' -ForegroundColor Cyan
  $Url=(& vercel.cmd deploy --yes | Select-Object -Last 1).Trim()
 }
 if($LASTEXITCODE -ne 0){throw 'Vercel deployment failed.'}
 if($Url -notmatch '^https://[a-zA-Z0-9.-]+\.vercel\.app/?$'){
  throw "Unexpected Vercel deployment URL. Manually inspect CLI output and do not promote: $Url"
 }
 $Url=$Url.TrimEnd('/')
 Write-Host "DEPLOYED: $Url" -ForegroundColor Green
 Write-Host 'Verifying prelaunch response and blocked checkout...' -ForegroundColor Cyan
 # Vercel CLI curl authenticates protected deployments without exposing a token.
 foreach($case in @(@('/','Bird Electronics'),@('/api/v16/status','commerceEnabled'),@('/api/orders','PRELAUNCH_ONLY'))){
  $Path=[string]$case[0];$Expected=[string]$case[1]
  $Text=(& vercel.cmd curl $Path --deployment $Url 2>&1 | Out-String)
  # A correctly blocked API may cause curl to exit nonzero on HTTP 503.
  if(($LASTEXITCODE -ne 0 -and $Path -ne '/api/orders') -or -not $Text.Contains($Expected)){
   throw "Prelaunch smoke failed for $Path on $Url. Production domain was NOT promoted."
  }
  Write-Host "PASS $Path" -ForegroundColor Green
 }
 $Result=@{ url=$Url; environment=$(if($Production){'production-staged'}else{'preview'}); smoke='passed'; domainPromoted=$false; commerce='disabled'; recordedAt=(Get-Date).ToUniversalTime().ToString('o') }
 $Output=Join-Path $Root 'research\catalog\v16-vercel-deployment.json'
 $Result|ConvertTo-Json -Depth 4|Set-Content -LiteralPath $Output -Encoding UTF8
 if($Production){
  Write-Host 'Smoke passed. Promoting tested production deployment to assigned domain(s)...' -ForegroundColor Cyan
  & vercel.cmd promote $Url
  if($LASTEXITCODE -ne 0){throw "Deployment is healthy but automatic promotion failed. Keep staged URL: $Url"}
  $Result.domainPromoted=$true
  $Result.environment='production-promoted'
  $Result|ConvertTo-Json -Depth 4|Set-Content -LiteralPath $Output -Encoding UTF8
  Write-Host 'PRODUCTION LAUNCH PROMOTED. PUBLIC MODE: BRANDED PRELAUNCH ONLY; NO ORDERS OR PAYMENTS.' -ForegroundColor Green
 }else{
  Write-Host 'Preview deployed and tested. To promote a commercial-safe launch, rerun with -Production -CommercialHostingConfirmed.' -ForegroundColor Yellow
 }
 Write-Host "Deployment report: $Output"
} finally {Pop-Location}
