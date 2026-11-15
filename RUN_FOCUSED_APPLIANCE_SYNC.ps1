# Bird Electronics v10 focused Star Tech appliance listing research collector.
# No sitewide sitemap queue. No Bird inventory, selling price or stock changes.
param(
 [string]$ProjectPath = 'G:\bird-electronics',
 [string]$Categories = '',
 [int]$MaxPages = 250,
 [int]$MaxPagesPerCategory = 35,
 [double]$DelaySeconds = 1.5,
 [switch]$Resume
)
$ErrorActionPreference = 'Stop'
$ProjectPath = [IO.Path]::GetFullPath($ProjectPath)
if (-not (Test-Path -LiteralPath (Join-Path $ProjectPath '.git'))) {throw 'Bird Electronics project missing .git'}
$PythonScript = Join-Path $ProjectPath 'scripts\focused_appliance_sync.py'
if (-not (Test-Path -LiteralPath $PythonScript)) {throw "Focused collector is missing: $PythonScript"}
if ($MaxPages -lt 1 -or $MaxPagesPerCategory -lt 1 -or $DelaySeconds -lt 1) {throw 'Invalid limits.'}
$Cmd = Get-Command python.exe -ErrorAction SilentlyContinue
if ($Cmd) {$Executable=$Cmd.Source;$ArgsPrefix=@()}
else {
 $Py = Get-Command py.exe -ErrorAction SilentlyContinue
 if (-not $Py) {throw 'Python 3 required.'}
 $Executable=$Py.Source;$ArgsPrefix=@('-3')
}
$Catalog=Join-Path $ProjectPath 'research\catalog\discovered-products.json'
$Backups=Join-Path $ProjectPath 'research\catalog\backups'
New-Item -ItemType Directory -Path $Backups -Force | Out-Null
$Stamp=Get-Date -Format 'yyyyMMdd_HHmmss'
if (Test-Path -LiteralPath $Catalog) {
 $Backup=Join-Path $Backups "before-focused-appliances-$Stamp.json"
 Copy-Item -LiteralPath $Catalog -Destination $Backup
 Write-Host "Preserved research index: $Backup" -ForegroundColor Yellow
}
$State=Join-Path $ProjectPath 'research\catalog\focused-sync-state.json'
if (Test-Path -LiteralPath $State) {
 Copy-Item -LiteralPath $State -Destination (Join-Path $Backups "focused-state-$Stamp.json")
}
Set-Location $ProjectPath
$env:PYTHONIOENCODING='utf-8'
Write-Host 'Starting focused Bangladesh appliance catalog extraction (research-only)...' -ForegroundColor Cyan
$Arguments=@($ArgsPrefix)+@($PythonScript,'--max-pages',[string]$MaxPages,'--max-pages-per-category',[string]$MaxPagesPerCategory,'--delay',[string]$DelaySeconds)
if ($Categories) {$Arguments+=@('--categories',$Categories)}
if ($Resume) {$Arguments+='--resume'}
& $Executable @Arguments
if ($LASTEXITCODE -ne 0) {throw "Focused appliance collector failed (exit $LASTEXITCODE). Check the source access and report."}
$Report=Join-Path $ProjectPath 'research\catalog\focused-sync-report.json'
if (Test-Path $Report) {
 $Data=Get-Content -LiteralPath $Report -Raw | ConvertFrom-Json
 Write-Host "Research entries: $($Data.indexedTotal); added this run: $($Data.newThisRun)" -ForegroundColor Green
 Write-Host "Successful pages: $($Data.successfulPages); failed: $($Data.failedRequests)"
 $Data.categories | Format-Table category,pages,cards,new,errors -AutoSize
}
Write-Host 'Restart npm.cmd run dev to refresh product counts.' -ForegroundColor Cyan
