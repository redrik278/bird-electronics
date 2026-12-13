param([string]$ProjectPath='G:\bird-electronics')
$ErrorActionPreference='Stop';$env:NODE_ENV='production'
Push-Location $ProjectPath
try { & npm.cmd run build; if($LASTEXITCODE -ne 0){throw 'Build failed'}; & npm.cmd run start } finally { Pop-Location }
