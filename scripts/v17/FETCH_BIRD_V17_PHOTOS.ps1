param([Parameter(Mandatory=$true)][string]$ProjectPath)
$ErrorActionPreference='Stop'
$manifestPath=Join-Path $ProjectPath 'public\bird-v17\photo-sources.json'
$manifest=Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
$dest=Join-Path $ProjectPath 'public\bird-v17\photos'
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Add-Type -AssemblyName System.Drawing
$ok=0;$failed=@()
foreach($photo in $manifest.photos){
 $out=Join-Path $dest ($photo.key+'.jpg')
 if(Test-Path -LiteralPath $out){$ok++;continue}
 $id=[int]$photo.id
 $source="https://images.pexels.com/photos/$id/pexels-photo-$id.jpeg?auto=compress&cs=tinysrgb&w=1920&q=84"
 $temp=$out+'.tmp'
 try{
  Invoke-WebRequest -UseBasicParsing -Uri $source -Headers @{'Accept'='image/jpeg';'User-Agent'='BirdElectronicsMediaAudit/1.0'} -OutFile $temp -TimeoutSec 30
  $data=[System.IO.File]::ReadAllBytes($temp)
  if($data.Length -lt 5000 -or $data[0] -ne 255 -or $data[1] -ne 216){throw 'Not a JPEG photo'}
  $photoImage=[System.Drawing.Image]::FromFile($temp)
  try{$w=$photoImage.Width;$h=$photoImage.Height}finally{$photoImage.Dispose()}
  if($w -lt 550 -or $h -lt 550){throw "Downloaded photo too small ($w x $h)"}
  Move-Item -LiteralPath $temp -Destination $out -Force
  $ok++
  Write-Host "PHOTO $($photo.key): $w x $h | sourced from original $($photo.width) x $($photo.height)" -ForegroundColor Green
 }catch{
  Remove-Item -LiteralPath $temp -Force -ErrorAction SilentlyContinue
  $failed+=@{category=$photo.key;error=$_.Exception.Message}
  Write-Host "PHOTO PENDING $($photo.key): $($_.Exception.Message)" -ForegroundColor Yellow
 }
}
$report=@{saved=$ok;total=$manifest.photos.Count;failures=$failed;sourceLicense=$manifest.licenseUrl;pendingExactPhotoCategories=$manifest.pendingExactPhotoCategories}
$report|ConvertTo-Json -Depth 8|Set-Content -LiteralPath (Join-Path $ProjectPath 'research\catalog\v17-photo-download.json') -Encoding UTF8
Write-Host "BIRD V17 PHOTO DOWNLOAD: $ok/$($manifest.photos.Count) verified sources cached. See report for pending assets."
# Installation does not claim success for any unverified image. CDN failures remain visible in the report.
