# Repair v10 AC gap by reading product detail model identifiers; research only.
param(
 [string]$ProjectPath='G:\bird-electronics',
 [int]$MaxPages=15,
 [int]$MaxDetails=250,
 [double]$DelaySeconds=1.5
)
$ErrorActionPreference='Stop'
$ProjectPath=[IO.Path]::GetFullPath($ProjectPath)
if(-not(Test-Path -LiteralPath (Join-Path $ProjectPath '.git'))) {throw 'Bird Electronics Git project missing.'}
$Script=Join-Path $ProjectPath 'scripts\ac_model_recovery.py'
if(-not(Test-Path -LiteralPath $Script)) {throw 'Install the v10.1 AC recovery patch first.'}
if($MaxPages -lt 1 -or $MaxDetails -lt 1 -or $DelaySeconds -lt 1) {throw 'Invalid limits.'}
$Py=Get-Command python.exe -ErrorAction SilentlyContinue
if($Py){$Exe=$Py.Source;$Prefix=@()}else{
 $Py=Get-Command py.exe -ErrorAction SilentlyContinue
 if(-not $Py){throw 'Python 3 missing.'};$Exe=$Py.Source;$Prefix=@('-3')
}
$Index=Join-Path $ProjectPath 'research\catalog\discovered-products.json'
if(-not(Test-Path -LiteralPath $Index)) {throw 'Existing research catalog missing.'}
$Backups=Join-Path $ProjectPath 'research\catalog\backups'
New-Item -ItemType Directory -Path $Backups -Force|Out-Null
$Stamp=Get-Date -Format 'yyyyMMdd_HHmmss'
Copy-Item -LiteralPath $Index -Destination (Join-Path $Backups "before-ac-model-recovery-$Stamp.json")
$State=Join-Path $ProjectPath 'research\catalog\ac-recovery-state.json'
if(Test-Path -LiteralPath $State){Copy-Item -LiteralPath $State -Destination (Join-Path $Backups "ac-recovery-state-$Stamp.json")}
$env:PYTHONIOENCODING='utf-8'
Set-Location $ProjectPath
Write-Host 'Recovering AC model identifiers from public product detail pages...' -ForegroundColor Cyan
& $Exe @Prefix $Script '--max-pages' ([string]$MaxPages) '--max-details' ([string]$MaxDetails) '--delay' ([string]$DelaySeconds)
if($LASTEXITCODE -ne 0){throw "AC model recovery failed with exit code $LASTEXITCODE"}
Write-Host 'AC research recovery finished. See research\catalog\ac-recovery-report.json' -ForegroundColor Green
