# Bird Electronics research catalog refresh. Windows PowerShell 5.1+.
# Run only when permitted by source robots.txt/terms. No login/captcha bypass.
param(
 [string]$ProjectPath = 'G:\bird-electronics',
 [string]$Sources = '',
 [int]$MaxPages = 5000,
 [int]$MaxPerSource = 1800,
 [int]$MaxModels = 25000,
 [double]$DelaySeconds = 1.25,
 [switch]$Resume
)
$ErrorActionPreference = 'Stop'
$ProjectPath = [IO.Path]::GetFullPath($ProjectPath)
$Script = Join-Path $ProjectPath 'scripts\catalog_harvest.py'
if (-not (Test-Path -LiteralPath $Script)) {throw "Catalog harvester missing: $Script"}
if (-not (Test-Path -LiteralPath (Join-Path $ProjectPath '.git'))) {throw 'Wrong project directory.'}
if ($MaxPages -lt 1 -or $MaxPerSource -lt 1 -or $MaxModels -lt 1 -or $DelaySeconds -lt 1) {throw 'Invalid crawler limits.'}
$PythonCmd = Get-Command python.exe -ErrorAction SilentlyContinue
if ($PythonCmd) { $Executable = $PythonCmd.Source; $Prefix = @() }
else {
  $Py = Get-Command py.exe -ErrorAction SilentlyContinue
  if (-not $Py) {throw 'Python 3 is required. Install Python 3, then reopen PowerShell.'}
  $Executable = $Py.Source; $Prefix = @('-3')
}
Set-Location $ProjectPath
$env:PYTHONIOENCODING = 'utf-8'
Write-Host "Bird Electronics catalog research refresh" -ForegroundColor Cyan
Write-Host "Project: $ProjectPath"
Write-Host 'Products remain RESEARCH-ONLY, with Bird selling price 0 and stock 0.' -ForegroundColor Yellow
$Arguments = @($Prefix) + @($Script,'--max-pages',"$MaxPages",'--max-per-source',"$MaxPerSource",'--max-products',"$MaxModels",'--delay',"$DelaySeconds")
if ($Sources) { $Arguments += @('--sources',$Sources) }
if ($Resume) { $Arguments += '--resume' }
& $Executable @Arguments
if ($LASTEXITCODE -ne 0) {throw "Harvester failed (exit $LASTEXITCODE); inspect research\catalog\crawl-state.json"}
$Report = Join-Path $ProjectPath 'research\catalog\catalog-report.json'
if (Test-Path -LiteralPath $Report) {
  $Data = Get-Content -LiteralPath $Report -Raw | ConvertFrom-Json
  Write-Host "Discovered unique models: $($Data.discoveredUniqueModels)" -ForegroundColor Green
  Write-Host "Remaining queue: $($Data.remainingQueue)"
  Write-Host "Results: $ProjectPath\research\catalog"
}
Write-Host 'Restart npm.cmd run dev to refresh the local storefront.' -ForegroundColor Cyan
