# =============================================================================
# setup-android.ps1 - Prepares the Capacitor Android project for Galaxy Store.
#   * npm install + "npx cap add android" (first run only)
#   * copies the Samsung IAP Capacitor plugin (native/samsung-iap)
#   * patches app/build.gradle: .aar libs, versionCode/versionName, release signing
#   * patches MainActivity (registerPlugin) and AndroidManifest (IAP permission)
#   * generates icons/splash and runs "npx cap sync android"
# Safe to run repeatedly (idempotent).
# Usage: powershell -ExecutionPolicy Bypass -File tools/setup-android.ps1 -VersionCode 1
# (ASCII only on purpose: Windows PowerShell 5.1 reads BOM-less files as ANSI.)
# =============================================================================
param([int]$VersionCode = 1)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $root
$utf8 = New-Object Text.UTF8Encoding $false
function Read-Text($p) { [IO.File]::ReadAllText($p) }
function Write-Text($p, $t) { [IO.File]::WriteAllText($p, $t, $utf8) }

if (-not (Get-Command npx -ErrorAction SilentlyContinue)) { throw 'Node.js bulunamadi. https://nodejs.org (LTS) kurup tekrar dene.' }

if (-not (Test-Path 'node_modules')) { Write-Host '== npm install'; npm install; if ($LASTEXITCODE) { throw 'npm install basarisiz' } }
if (-not (Test-Path 'android')) { Write-Host '== npx cap add android'; npx cap add android; if ($LASTEXITCODE) { throw 'cap add android basarisiz' } }

$version = (Get-Content package.json -Raw | ConvertFrom-Json).version

# --- 1) Samsung IAP plugin source
$dst = 'android/app/src/main/java/com/chronodefense/samsungiap'
New-Item -ItemType Directory -Force -Path $dst | Out-Null
Copy-Item 'native/samsung-iap/SamsungIapPlugin.java' $dst -Force
Write-Host '== Samsung IAP eklentisi kopyalandi'

New-Item -ItemType Directory -Force -Path 'android/app/libs' | Out-Null
$aar = Get-ChildItem 'android/app/libs' -Filter '*.aar' -ErrorAction SilentlyContinue
if (-not $aar) {
  Write-Warning 'android/app/libs icinde Samsung IAP .aar YOK. developer.samsung.com > Galaxy IAP > SDK indir ve .aar dosyasini android/app/libs/ icine koy. (Olmadan derleme basarisiz olur.)'
}

# --- 2) app/build.gradle
$g = 'android/app/build.gradle'
$t = Read-Text $g
if ($t -notmatch "include: \['\*\.aar'\]") {
  $t = [regex]::Replace($t, 'dependencies\s*\{', "dependencies {`n    implementation fileTree(dir: 'libs', include: ['*.aar'])  // Samsung IAP SDK", 1)
}
$t = [regex]::Replace($t, 'versionCode\s+\d+', "versionCode $VersionCode")
$t = [regex]::Replace($t, 'versionName\s+"[^"]*"', "versionName `"$version`"")
if ($t -notmatch 'chrono-signing') {
  $head = @'
// chrono-signing: release imzasi ../keystore.properties dosyasindan okunur (tools/make-keystore.ps1)
def keystorePropertiesFile = rootProject.file("../keystore.properties")
def keystoreProperties = new Properties()
if (keystorePropertiesFile.exists()) { keystoreProperties.load(new FileInputStream(keystorePropertiesFile)) }

'@
  $t = [regex]::Replace($t, '(?m)^android\s*\{', $head + "android {", 1)
  $sign = @'
    signingConfigs {
        release {
            if (keystorePropertiesFile.exists()) {
                storeFile rootProject.file("../" + keystoreProperties['storeFile'])
                storePassword keystoreProperties['storePassword']
                keyAlias keystoreProperties['keyAlias']
                keyPassword keystoreProperties['keyPassword']
            }
        }
    }
    buildTypes {
'@
  $t = [regex]::Replace($t, 'buildTypes\s*\{', $sign, 1)
  $t = [regex]::Replace($t, '(buildTypes\s*\{\s*release\s*\{)', "`$1`n            if (keystorePropertiesFile.exists()) signingConfig signingConfigs.release", 1)
}
Write-Text $g $t
Write-Host "== build.gradle: versionCode $VersionCode, versionName $version, imzalama ayari"

# --- 3) MainActivity: register the local plugin
$ma = Get-ChildItem 'android/app/src/main/java' -Recurse -Filter 'MainActivity.java' | Select-Object -First 1
if ($ma) {
  $m = Read-Text $ma.FullName
  if ($m -notmatch 'SamsungIapPlugin') {
    $pkg = ([regex]::Match($m, 'package\s+[\w\.]+;')).Value
    $m = @"
$pkg

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.chronodefense.samsungiap.SamsungIapPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SamsungIapPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
"@
    Write-Text $ma.FullName $m
  }
  Write-Host '== MainActivity: SamsungIap kaydedildi'
}

# --- 4) AndroidManifest: IAP permission + Galaxy Store package visibility
$mf = 'android/app/src/main/AndroidManifest.xml'
$x = Read-Text $mf
if ($x -notmatch 'com.samsung.android.iap.permission.BILLING') {
  $x = $x.Replace('<application', "<uses-permission android:name=`"com.samsung.android.iap.permission.BILLING`" />`n    <queries>`n        <package android:name=`"com.sec.android.app.samsungapps`" />`n    </queries>`n`n    <application")
  Write-Text $mf $x
}
Write-Host '== AndroidManifest: IAP izni eklendi'

# --- 5) Icons / splash + sync
Write-Host '== ikon/splash uretiliyor'
npx capacitor-assets generate --android --iconBackgroundColor '#3b2f25' --iconBackgroundColorDark '#3b2f25' --splashBackgroundColor '#2a211a' --splashBackgroundColorDark '#2a211a'
Write-Host '== npx cap sync android'
npx cap sync android
if ($LASTEXITCODE) { throw 'cap sync basarisiz' }
Write-Host ''
Write-Host 'Hazir. Imzali APK icin: powershell -ExecutionPolicy Bypass -File tools/build-galaxy.ps1'
