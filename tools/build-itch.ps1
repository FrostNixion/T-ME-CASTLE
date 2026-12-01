# =============================================================================
# build-itch.ps1 - Packages the HTML5 build for itch.io.
# Output: dist/zaman-kalesi-web-v<version>.zip  (index.html at the zip ROOT)
# Zip entries use forward slashes (PowerShell 5.1 Compress-Archive writes
# backslashes, which itch.io cannot resolve for files in subfolders).
# Usage: powershell -ExecutionPolicy Bypass -File tools/build-itch.ps1
# =============================================================================
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $root

$cfg = Get-Content 'www/js/config.js' -Raw
if ($cfg -match "webStore:\s*true" -or $cfg -match "sandbox:\s*true") { Write-Warning "config.js: webStore/sandbox acik. itch.io surumunde gercek para magazasi kapali olmali (webStore:false, sandbox:false)." }
if ((Get-Content 'www/privacy.html' -Raw) -match 'DEVELOPER_EMAIL') { Write-Warning 'www/privacy.html icinde DEVELOPER_EMAIL yer tutucusu duruyor.' }

$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
New-Item -ItemType Directory -Force -Path dist | Out-Null
$zipPath = Join-Path $root "dist/zaman-kalesi-web-v$version.zip"
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }

$src = (Resolve-Path 'www').Path
$zip = [System.IO.Compression.ZipFile]::Open($zipPath, 'Create')
$n = 0; $bytes = 0
try {
  Get-ChildItem $src -Recurse -File | ForEach-Object {
    $rel = $_.FullName.Substring($src.Length + 1).Replace('\', '/')
    [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel, 'Optimal')
    $n++; $bytes += $_.Length
  }
} finally { $zip.Dispose() }

$kb = [Math]::Round((Get-Item $zipPath).Length / 1KB)
Write-Host "itch.io paketi hazir: dist/zaman-kalesi-web-v$version.zip  ($n dosya, $kb KB)"
Write-Host 'itch.io: Kind of project = HTML, zip dosyasini yukle, "This file will be played in the browser" isaretle.'
