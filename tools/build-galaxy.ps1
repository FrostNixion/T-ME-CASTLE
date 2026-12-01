# =============================================================================
# build-galaxy.ps1 - Builds the signed release APK for Samsung Galaxy Store.
# Output: dist/zaman-kalesi-galaxy-v<version>-<versionCode>.apk
# Usage: powershell -ExecutionPolicy Bypass -File tools/build-galaxy.ps1 -VersionCode 1
#   Increase -VersionCode by 1 for every new upload to Galaxy Store.
# =============================================================================
param([int]$VersionCode = 1)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $root

# Release checks
$cfg = Get-Content 'www/js/config.js' -Raw
if ($cfg -match "samsungMode:\s*'test'") { Write-Warning "config.js: samsungMode 'test'. Galaxy Store'a YUKLEMEDEN ONCE 'production' yap (test modunda gercek odeme alinmaz)." }
if ($cfg -match "sandbox:\s*true") { throw "config.js: store.sandbox true. Yayin icin false olmali." }
if (-not (Test-Path 'keystore.properties')) { throw 'keystore.properties yok. Once: tools/make-keystore.ps1' }
if ((Get-Content 'www/privacy.html' -Raw) -match 'DEVELOPER_EMAIL') { Write-Warning 'www/privacy.html icinde DEVELOPER_EMAIL yer tutucusu duruyor; kendi e-postanla degistir.' }

& (Join-Path $PSScriptRoot 'setup-android.ps1') -VersionCode $VersionCode

if (-not $env:JAVA_HOME) {
  foreach ($c in @("$env:ProgramFiles\Android\Android Studio\jbr", "$env:LOCALAPPDATA\Programs\Android Studio\jbr")) { if (Test-Path $c) { $env:JAVA_HOME = $c; break } }
}
Push-Location android
try {
  .\gradlew.bat assembleRelease
  if ($LASTEXITCODE) { throw 'Gradle derlemesi basarisiz' }
} finally { Pop-Location }

$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
New-Item -ItemType Directory -Force -Path dist | Out-Null
$apk = Get-ChildItem 'android/app/build/outputs/apk/release' -Filter '*.apk' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
$out = "dist/zaman-kalesi-galaxy-v$version-$VersionCode.apk"
Copy-Item $apk.FullName $out -Force
Write-Host "APK hazir: $out  (Galaxy Store Seller Portal > Binary bolumune yukle)"
