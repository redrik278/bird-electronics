param([string]$ProjectPath='G:\bird-electronics',[string]$BaseUrl='http://127.0.0.1:3000')
$ErrorActionPreference='Stop'
if(-not (Test-Path -LiteralPath (Join-Path $ProjectPath 'package.json'))){throw 'Project folder missing.'}
Push-Location $ProjectPath
try{
  & node.exe --test 'tests/v15-rules.test.mjs'
  if($LASTEXITCODE -ne 0){throw 'v15 unit tests failed.'}
  & node.exe 'scripts/v15/static-verify.mjs'
  if($LASTEXITCODE -ne 0){throw 'v15 structural tests failed.'}
  & node.exe 'scripts/v15/smoke.mjs' $BaseUrl
  if($LASTEXITCODE -ne 0){throw 'HTTP smoke tests failed; start npm.cmd run dev in a separate PowerShell window.'}
  & node.exe 'scripts/v15/readiness.mjs'
  if($LASTEXITCODE -ne 0){throw 'Readiness report failed.'}
}finally{Pop-Location}
