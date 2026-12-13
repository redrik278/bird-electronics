[CmdletBinding()]
param([string]$ProjectPath='G:\bird-electronics',[switch]$RunIntegration,[string]$ContainerName='bird-electronics-db')
$ErrorActionPreference='Stop'
if(!(Test-Path -LiteralPath (Join-Path $ProjectPath 'package.json'))){throw 'Project directory not found.'}
Push-Location -LiteralPath $ProjectPath
try{
 Write-Host '=== BIRD ELECTRONICS v37.1: ORDERS & PAYMENTS QA ===' -ForegroundColor Cyan
 $env:BIRD_V37_PROJECT=$ProjectPath
 & node --test 'tests/v37-orders-payments.test.mjs'
 if($LASTEXITCODE -ne 0){throw 'Order/payment unit and security tests failed.'}
 Write-Host 'Checking the existing order/payment database in READ-ONLY mode...' -ForegroundColor Cyan
 & node --env-file-if-exists=.env.local 'scripts/v37/audit-orders-payments.mjs'
 if($LASTEXITCODE -ne 0){throw 'Read-only order/payment audit found errors or inconsistencies; see results above.'}
 if($RunIntegration){
  Write-Host 'Setting up a SEPARATE local PostgreSQL QA database (never the real store database)...' -ForegroundColor Cyan
  $docker=Get-Command docker -ErrorAction Stop
  $dbUser=(@(& node --env-file-if-exists=.env.local -e "if(!process.env.DATABASE_URL)process.exit(2);console.log(decodeURIComponent(new URL(process.env.DATABASE_URL).username))") -join '').Trim()
  if($LASTEXITCODE -ne 0 -or $dbUser -notmatch '^[a-z_][a-z_0-9]*$'){throw 'Could not safely determine the local application DB role.'}
  $super=(@(& docker exec $ContainerName printenv POSTGRES_USER) -join '').Trim()
  if($LASTEXITCODE -ne 0 -or $super -notmatch '^[a-z_][a-z_0-9]*$'){throw 'Could not safely identify the local Docker PostgreSQL superuser.'}
  $exists=(@(& docker exec $ContainerName psql -U $super -d postgres -tAc "SELECT CASE WHEN EXISTS (SELECT 1 FROM pg_database WHERE datname='bird_electronics_v37_test') THEN 1 ELSE 0 END") -join '').Trim()
  if($LASTEXITCODE -ne 0){throw 'Could not check whether isolated test DB exists.'}
  if($exists -notin @('0','1')){throw 'PostgreSQL did not return a valid test database status. Check Docker/container connectivity.'}
  if($exists -ne '1'){
   & docker exec $ContainerName psql -v ON_ERROR_STOP=1 -U $super -d postgres -c "CREATE DATABASE bird_electronics_v37_test OWNER $dbUser"
   if($LASTEXITCODE -ne 0){throw 'Creating isolated test database failed. Main database unchanged.'}
  }
  Write-Host 'Running synthetic COD, bKash, Nagad and MOCKED SSLCommerz transactions in test database only...' -ForegroundColor Cyan
  & node --env-file-if-exists=.env.local 'scripts/v37/qa-integration.mjs'
  if($LASTEXITCODE -ne 0){throw 'Isolated integration suite failed. Do not treat payment launch as approved.'}
 }
 Write-Host '=== v37.1 QA PASSED FOR EXECUTED CHECKS ===' -ForegroundColor Green
 if(!$RunIntegration){Write-Host 'For transaction-level tests using a disposable local DB, run this script again with -RunIntegration.' -ForegroundColor Yellow}
 Write-Host 'Note: SSLCommerz mock success does not establish real provider settlement. Real bKash/Nagad and COD remittances also need human ledger reconciliation.' -ForegroundColor Yellow
}finally{Pop-Location;Remove-Item Env:BIRD_V37_PROJECT -ErrorAction SilentlyContinue}
