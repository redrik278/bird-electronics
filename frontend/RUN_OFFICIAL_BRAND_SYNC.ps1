# First-party manufacturer research collector. Windows PowerShell 5.1+, Python 3.10+.
param([string]$ProjectPath='G:\bird-electronics',[string]$Brands='walton,vision,haier,hisense',[int]$MaxPages=1200,[int]$MaxModels=30000,[double]$DelaySeconds=1.25,[switch]$Resume)
$ErrorActionPreference='Stop'
if (-not (Test-Path -LiteralPath (Join-Path $ProjectPath '.git'))) {throw 'Git project missing.'}
$Script=Join-Path $ProjectPath 'scripts\sync_official_brands.py'
if (-not (Test-Path -LiteralPath $Script)) {throw 'Official source sync missing.'}
$Python=Get-Command python.exe -ErrorAction SilentlyContinue
if ($Python){$Exe=$Python.Source;$Prefix=@()}else{$Py=Get-Command py.exe -ErrorAction SilentlyContinue;if (-not $Py){throw 'Python 3 required.'};$Exe=$Py.Source;$Prefix=@('-3')}
Set-Location $ProjectPath
Write-Host 'Research sync: manufacturer sites (no stock or Bird prices modified)' -ForegroundColor Cyan
$ArgsList=@($Prefix)+@($Script,'--brands',$Brands,'--max-pages',"$MaxPages",'--max-models',"$MaxModels",'--delay',"$DelaySeconds")
if($Resume){$ArgsList+='--resume'}
& $Exe @ArgsList
if($LASTEXITCODE -ne 0){throw 'Manufacturer catalog sync failed. Existing catalog retained.'}
Write-Host "Research index: $ProjectPath\research\catalog\discovered-products.json" -ForegroundColor Green
Write-Host 'Restart npm.cmd run dev to refresh catalog. Review source URLs, image rights, prices and real stock before publishing.'
