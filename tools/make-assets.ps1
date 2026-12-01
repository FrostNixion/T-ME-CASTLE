# =============================================================================
# make-assets.ps1 - Generates the source images that @capacitor/assets turns
# into every Android launcher icon / splash density (illustration style:
# paper castle + hourglass, ink outlines, solid drop shadows - no neon).
#   assets/icon-only.png        1024x1024 (legacy icon)
#   assets/icon-foreground.png  1024x1024 (adaptive icon, transparent)
#   assets/icon-background.png  1024x1024 (adaptive icon background)
#   assets/splash.png           2732x2732
#   assets/splash-dark.png      2732x2732
# Usage: powershell -ExecutionPolicy Bypass -File tools/make-assets.ps1
# (ASCII only on purpose: Windows PowerShell 5.1 reads BOM-less files as ANSI.)
# =============================================================================
Add-Type -AssemblyName System.Drawing

$out = Join-Path $PSScriptRoot '..\assets'
New-Item -ItemType Directory -Force -Path $out | Out-Null
$out = (Resolve-Path $out).Path

function New-Color([string]$hex, [int]$a = 255) {
  $n = [Convert]::ToInt32($hex.TrimStart('#'), 16)
  return [System.Drawing.Color]::FromArgb($a, ($n -shr 16) -band 255, ($n -shr 8) -band 255, $n -band 255)
}
function New-Pen([string]$hex, [double]$w) {
  $p = New-Object System.Drawing.Pen (New-Color $hex), ([float]$w)
  $p.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $p.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $p.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  return $p
}
function Brush([string]$hex, [int]$a = 255) { return New-Object System.Drawing.SolidBrush (New-Color $hex $a) }
function PF([double]$x, [double]$y) { return New-Object System.Drawing.PointF ([float]$x), ([float]$y) }

function Fill-Background($g, [int]$size) {
  $g.FillRectangle((Brush '#3b2f25'), 0, 0, $size, $size)
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $r = $size * 0.62
  $path.AddEllipse([float]($size / 2 - $r), [float]($size * 0.48 - $r), [float]($r * 2), [float]($r * 2))
  $br = New-Object System.Drawing.Drawing2D.PathGradientBrush $path
  $br.CenterColor = New-Color '#5a4836'
  $br.SurroundColors = @((New-Color '#3b2f25' 0))
  $g.FillPath($br, $path); $br.Dispose(); $path.Dispose()
}

# Castle + hourglass emblem, centered at (cx, cy), scale s (= half width)
function Draw-Emblem($g, [double]$cx, [double]$cy, [double]$s) {
  $k = $s / 100.0
  $ink = New-Pen '#1d1a17' (8 * $k)
  # ground shadow
  $g.FillEllipse((Brush '#000000' 90), [float]($cx - 80 * $k), [float]($cy + 96 * $k), [float](170 * $k), [float](28 * $k))
  # castle body with crenellations
  $body = @(
    (PF ($cx - 78 * $k) ($cy + 108 * $k)), (PF ($cx - 78 * $k) ($cy - 30 * $k)), (PF ($cx - 50 * $k) ($cy - 30 * $k)), (PF ($cx - 50 * $k) ($cy - 52 * $k)),
    (PF ($cx - 26 * $k) ($cy - 52 * $k)), (PF ($cx - 26 * $k) ($cy - 30 * $k)), (PF ($cx + 26 * $k) ($cy - 30 * $k)), (PF ($cx + 26 * $k) ($cy - 52 * $k)),
    (PF ($cx + 50 * $k) ($cy - 52 * $k)), (PF ($cx + 50 * $k) ($cy - 30 * $k)), (PF ($cx + 78 * $k) ($cy - 30 * $k)), (PF ($cx + 78 * $k) ($cy + 108 * $k))
  )
  $g.FillPolygon((Brush '#f3ead6'), $body); $g.DrawPolygon($ink, $body)
  # roof band
  $roof = @((PF ($cx - 90 * $k) ($cy - 30 * $k)), (PF ($cx + 90 * $k) ($cy - 30 * $k)), (PF ($cx + 74 * $k) ($cy - 6 * $k)), (PF ($cx - 74 * $k) ($cy - 6 * $k)))
  $g.FillPolygon((Brush '#b5542a'), $roof); $g.DrawPolygon($ink, $roof)
  # gate
  $gate = New-Object System.Drawing.Drawing2D.GraphicsPath
  $gate.AddArc([float]($cx - 24 * $k), [float]($cy + 46 * $k), [float](48 * $k), [float](48 * $k), 180, 180)
  $gate.AddLine([float]($cx + 24 * $k), [float]($cy + 70 * $k), [float]($cx + 24 * $k), [float]($cy + 108 * $k))
  $gate.AddLine([float]($cx - 24 * $k), [float]($cy + 108 * $k), [float]($cx - 24 * $k), [float]($cy + 70 * $k))
  $gate.CloseFigure()
  $g.FillPath((Brush '#3b2f25'), $gate); $g.DrawPath($ink, $gate)
  # hourglass
  $hg = New-Pen '#1d1a17' (7 * $k)
  $g.DrawLine($hg, [float]($cx - 30 * $k), [float]($cy + 4 * $k), [float]($cx + 30 * $k), [float]($cy + 4 * $k))
  $g.DrawLine($hg, [float]($cx - 30 * $k), [float]($cy + 40 * $k), [float]($cx + 30 * $k), [float]($cy + 40 * $k))
  $sand1 = @((PF ($cx - 18 * $k) ($cy + 10 * $k)), (PF ($cx + 18 * $k) ($cy + 10 * $k)), (PF $cx ($cy + 22 * $k)))
  $sand2 = @((PF ($cx - 16 * $k) ($cy + 36 * $k)), (PF ($cx + 16 * $k) ($cy + 36 * $k)), (PF $cx ($cy + 26 * $k)))
  $g.FillPolygon((Brush '#d9a441'), $sand1); $g.FillPolygon((Brush '#d9a441'), $sand2)
  $g.DrawBezier($hg, (PF ($cx - 24 * $k) ($cy + 4 * $k)), (PF ($cx - 22 * $k) ($cy + 20 * $k)), (PF ($cx - 4 * $k) ($cy + 18 * $k)), (PF ($cx - 4 * $k) ($cy + 22 * $k)))
  $g.DrawBezier($hg, (PF ($cx + 24 * $k) ($cy + 4 * $k)), (PF ($cx + 22 * $k) ($cy + 20 * $k)), (PF ($cx + 4 * $k) ($cy + 18 * $k)), (PF ($cx + 4 * $k) ($cy + 22 * $k)))
  $g.DrawBezier($hg, (PF ($cx - 24 * $k) ($cy + 40 * $k)), (PF ($cx - 22 * $k) ($cy + 26 * $k)), (PF ($cx - 4 * $k) ($cy + 28 * $k)), (PF ($cx - 4 * $k) ($cy + 22 * $k)))
  $g.DrawBezier($hg, (PF ($cx + 24 * $k) ($cy + 40 * $k)), (PF ($cx + 22 * $k) ($cy + 26 * $k)), (PF ($cx + 4 * $k) ($cy + 28 * $k)), (PF ($cx + 4 * $k) ($cy + 22 * $k)))
  # flag
  $g.DrawLine($ink, [float]($cx + 38 * $k), [float]($cy - 52 * $k), [float]($cx + 38 * $k), [float]($cy - 96 * $k))
  $flag = @((PF ($cx + 38 * $k) ($cy - 96 * $k)), (PF ($cx + 76 * $k) ($cy - 86 * $k)), (PF ($cx + 38 * $k) ($cy - 74 * $k)))
  $g.FillPolygon((Brush '#c8463d'), $flag); $g.DrawPolygon((New-Pen '#1d1a17' (5 * $k)), $flag)
}

function New-Canvas([int]$size, [bool]$transparent) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  if ($transparent) { $g.Clear([System.Drawing.Color]::Transparent) }
  return @($bmp, $g)
}
function Save-Png($bmp, $g, [string]$name) {
  $g.Dispose()
  $p = Join-Path $out $name
  $bmp.Save($p, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
  Write-Host "  -> $p"
}
function Draw-Title($g, [string]$text, [double]$cx, [double]$y, [double]$size, [string]$fill, [double]$stroke) {
  $fam = New-Object System.Drawing.FontFamily 'Arial'
  $sf = New-Object System.Drawing.StringFormat; $sf.Alignment = 'Center'
  $sh = New-Object System.Drawing.Drawing2D.GraphicsPath
  $sh.AddString($text, $fam, [int][System.Drawing.FontStyle]::Bold, [float]$size, (PF ($cx + $size * 0.05) ($y + $size * 0.08)), $sf)
  $g.FillPath((Brush '#000000' 110), $sh)
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $p.AddString($text, $fam, [int][System.Drawing.FontStyle]::Bold, [float]$size, (PF $cx $y), $sf)
  $g.DrawPath((New-Pen '#1d1a17' $stroke), $p)
  $g.FillPath((Brush $fill), $p)
}

Write-Host "Generating Capacitor asset sources in $out"
$c = New-Canvas 1024 $false; Fill-Background $c[1] 1024; Draw-Emblem $c[1] 512 470 300; Save-Png $c[0] $c[1] 'icon-only.png'
$c = New-Canvas 1024 $true; Draw-Emblem $c[1] 512 470 220; Save-Png $c[0] $c[1] 'icon-foreground.png'
$c = New-Canvas 1024 $false; Fill-Background $c[1] 1024; Save-Png $c[0] $c[1] 'icon-background.png'

$title = 'ZAMAN KALES' + [char]0x0130   # "ZAMAN KALESI" with Turkish dotted capital I
foreach ($name in @('splash.png', 'splash-dark.png')) {
  $c = New-Canvas 2732 $false; $g = $c[1]
  Fill-Background $g 2732
  Draw-Emblem $g 1366 1060 300
  # Portrait phones see ~1260 px width after CENTER_CROP: keep texts inside it
  Draw-Title $g $title 1366 1530 148 '#f3ead6' 22
  Draw-Title $g 'C H R O N O   D E F E N S E' 1366 1740 60 '#d9a441' 10
  Save-Png $c[0] $g $name
}
Write-Host "Done. Next: npm run android:assets"
