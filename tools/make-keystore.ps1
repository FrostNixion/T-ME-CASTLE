# =============================================================================
# make-keystore.ps1 - Creates the release signing key (ONE TIME) and keystore.properties.
# KEEP keystore/ and keystore.properties SAFE: losing the key = you can never update the app.
# Both are in .gitignore. Back them up somewhere private.
# Usage: powershell -ExecutionPolicy Bypass -File tools/make-keystore.ps1
# =============================================================================
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $root

$kt = $null
foreach ($c in @("$env:JAVA_HOME\bin\keytool.exe", "$env:ProgramFiles\Android\Android Studio\jbr\bin\keytool.exe", "$env:LOCALAPPDATA\Programs\Android Studio\jbr\bin\keytool.exe")) { if ($c -and (Test-Path $c)) { $kt = $c; break } }
if (-not $kt) { $f = Get-ChildItem "$env:ProgramFiles\Java", "${env:ProgramFiles(x86)}\Java" -Recurse -Filter keytool.exe -ErrorAction SilentlyContinue | Select-Object -First 1; if ($f) { $kt = $f.FullName } }
if (-not $kt) { throw 'keytool bulunamadi. Android Studio kur (jbr icinde gelir) veya JAVA_HOME ayarla.' }

New-Item -ItemType Directory -Force -Path keystore | Out-Null
$ks = 'keystore/zaman-kalesi-release.jks'
if (Test-Path $ks) { throw "$ks zaten var. Ustune yazilmadi (anahtari kaybetmemek icin)." }

$pw = Read-Host 'Keystore sifresi (en az 6 karakter)' -AsSecureString
$plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($pw))
if ($plain.Length -lt 6) { throw 'Sifre en az 6 karakter olmali.' }
$cn = Read-Host 'Ad Soyad veya gelistirici adi (sertifikada gorunur)'

& $kt -genkeypair -v -keystore $ks -alias zamankalesi -keyalg RSA -keysize 2048 -validity 10000 -storepass $plain -keypass $plain -dname "CN=$cn, OU=Games, O=$cn, C=TR"
if ($LASTEXITCODE) { throw 'keytool basarisiz' }

$props = "storeFile=$ks`nstorePassword=$plain`nkeyAlias=zamankalesi`nkeyPassword=$plain`n"
[IO.File]::WriteAllText((Join-Path $root 'keystore.properties'), $props, (New-Object Text.UTF8Encoding $false))
Write-Host "Olusturuldu: $ks ve keystore.properties  ->  IKISINI DE GUVENLI YERE YEDEKLE."
