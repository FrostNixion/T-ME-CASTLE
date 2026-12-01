# =============================================================================
# make-itch-theme.ps1 - itch.io page theme images (ASCII only).
#   store-assets/itch-theme/banner-960x260.png   (Afis / header, transparent)
#   store-assets/itch-theme/background-1920x1200.jpg (Arka plan)
# Usage: powershell -ExecutionPolicy Bypass -File tools/make-itch-theme.ps1 -Frame <gameplay.png>
# =============================================================================
param([string]$Frame = '')
Add-Type -AssemblyName System.Drawing
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$out = Join-Path $root 'store-assets\itch-theme'
New-Item -ItemType Directory -Force -Path $out | Out-Null
if (-not $Frame) { $Frame = Join-Path $root 'store-assets\screenshot-1-1920x1080.png' }

function C([string]$hex, [int]$a = 255) { $n = [Convert]::ToInt32($hex.TrimStart('#'), 16); [System.Drawing.Color]::FromArgb($a, ($n -shr 16) -band 255, ($n -shr 8) -band 255, $n -band 255) }
function B([string]$hex, [int]$a = 255) { New-Object System.Drawing.SolidBrush (C $hex $a) }
function Pn([string]$hex, [double]$w) { $p = New-Object System.Drawing.Pen (C $hex), ([float]$w); $p.LineJoin = 'Round'; $p.StartCap = 'Round'; $p.EndCap = 'Round'; $p }
function PF([double]$x, [double]$y) { New-Object System.Drawing.PointF ([float]$x), ([float]$y) }

function Draw-Emblem($g, [double]$cx, [double]$cy, [double]$s) {
  $k = $s / 100.0; $ink = Pn '#1d1a17' (8 * $k)
  $g.FillEllipse((B '#000000' 90), [float]($cx - 80 * $k), [float]($cy + 96 * $k), [float](170 * $k), [float](28 * $k))
  $body = @((PF ($cx - 78 * $k) ($cy + 108 * $k)), (PF ($cx - 78 * $k) ($cy - 30 * $k)), (PF ($cx - 50 * $k) ($cy - 30 * $k)), (PF ($cx - 50 * $k) ($cy - 52 * $k)),
    (PF ($cx - 26 * $k) ($cy - 52 * $k)), (PF ($cx - 26 * $k) ($cy - 30 * $k)), (PF ($cx + 26 * $k) ($cy - 30 * $k)), (PF ($cx + 26 * $k) ($cy - 52 * $k)),
    (PF ($cx + 50 * $k) ($cy - 52 * $k)), (PF ($cx + 50 * $k) ($cy - 30 * $k)), (PF ($cx + 78 * $k) ($cy - 30 * $k)), (PF ($cx + 78 * $k) ($cy + 108 * $k)))
  $g.FillPolygon((B '#f3ead6'), $body); $g.DrawPolygon($ink, $body)
  $roof = @((PF ($cx - 90 * $k) ($cy - 30 * $k)), (PF ($cx + 90 * $k) ($cy - 30 * $k)), (PF ($cx + 74 * $k) ($cy - 6 * $k)), (PF ($cx - 74 * $k) ($cy - 6 * $k)))
  $g.FillPolygon((B '#b5542a'), $roof); $g.DrawPolygon($ink, $roof)
  $gate = New-Object System.Drawing.Drawing2D.GraphicsPath
  $gate.AddArc([float]($cx - 24 * $k), [float]($cy + 46 * $k), [float](48 * $k), [float](48 * $k), 180, 180)
  $gate.AddLine([float]($cx + 24 * $k), [float]($cy + 70 * $k), [float]($cx + 24 * $k), [float]($cy + 108 * $k))
  $gate.AddLine([float]($cx - 24 * $k), [float]($cy + 108 * $k), [float]($cx - 24 * $k), [float]($cy + 70 * $k)); $gate.CloseFigure()
  $g.FillPath((B '#3b2f25'), $gate); $g.DrawPath($ink, $gate)
  $hg = Pn '#1d1a17' (7 * $k)
  $g.DrawLine($hg, [float]($cx - 30 * $k), [float]($cy + 4 * $k), [float]($cx + 30 * $k), [float]($cy + 4 * $k))
  $g.DrawLine($hg, [float]($cx - 30 * $k), [float]($cy + 40 * $k), [float]($cx + 30 * $k), [float]($cy + 40 * $k))
  $g.FillPolygon((B '#d9a441'), @((PF ($cx - 18 * $k) ($cy + 10 * $k)), (PF ($cx + 18 * $k) ($cy + 10 * $k)), (PF $cx ($cy + 22 * $k))))
  $g.FillPolygon((B '#d9a441'), @((PF ($cx - 16 * $k) ($cy + 36 * $k)), (PF ($cx + 16 * $k) ($cy + 36 * $k)), (PF $cx ($cy + 26 * $k))))
  foreach ($sx in @(-1, 1)) {
    $g.DrawBezier($hg, (PF ($cx + $sx * 24 * $k) ($cy + 4 * $k)), (PF ($cx + $sx * 22 * $k) ($cy + 20 * $k)), (PF ($cx + $sx * 4 * $k) ($cy + 18 * $k)), (PF ($cx + $sx * 4 * $k) ($cy + 22 * $k)))
    $g.DrawBezier($hg, (PF ($cx + $sx * 24 * $k) ($cy + 40 * $k)), (PF ($cx + $sx * 22 * $k) ($cy + 26 * $k)), (PF ($cx + $sx * 4 * $k) ($cy + 28 * $k)), (PF ($cx + $sx * 4 * $k) ($cy + 22 * $k)))
  }
  $g.DrawLine($ink, [float]($cx + 38 * $k), [float]($cy - 52 * $k), [float]($cx + 38 * $k), [float]($cy - 96 * $k))
  $flag = @((PF ($cx + 38 * $k) ($cy - 96 * $k)), (PF ($cx + 76 * $k) ($cy - 86 * $k)), (PF ($cx + 38 * $k) ($cy - 74 * $k)))
  $g.FillPolygon((B '#c8463d'), $flag); $g.DrawPolygon((Pn '#1d1a17' (5 * $k)), $flag)
}
function Title($g, [string]$text, [double]$x, [double]$y, [double]$size, [string]$fill, [double]$stroke, [string]$align) {
  $fam = New-Object System.Drawing.FontFamily 'Arial'
  $sf = New-Object System.Drawing.StringFormat; $sf.Alignment = $align
  $sh = New-Object System.Drawing.Drawing2D.GraphicsPath
  $sh.AddString($text, $fam, 1, [float]$size, (PF ($x + $size * 0.05) ($y + $size * 0.08)), $sf)
  $g.FillPath((B '#000000' 140), $sh)
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $p.AddString($text, $fam, 1, [float]$size, (PF $x $y), $sf)
  $g.DrawPath((Pn '#1d1a17' $stroke), $p); $g.FillPath((B $fill), $p)
}
function New-G($bmp) { $g = [System.Drawing.Graphics]::FromImage($bmp); $g.SmoothingMode = 'AntiAlias'; $g.InterpolationMode = 'HighQualityBicubic'; $g }

# --- Banner (transparent): emblem + title, centered as a group ---
$bmp = New-Object System.Drawing.Bitmap 960, 260, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = New-G $bmp; $g.Clear([System.Drawing.Color]::Transparent)
$title = 'ZAMAN KALES' + [char]0x0130
$fam = New-Object System.Drawing.FontFamily 'Arial'
$mp = New-Object System.Drawing.Drawing2D.GraphicsPath
$mp.AddString($title, $fam, 1, 84, (PF 0 0), (New-Object System.Drawing.StringFormat))
$tw = $mp.GetBounds().Width
$ew = 150; $gap = 28; $x0 = (960 - ($ew + $gap + $tw)) / 2
Draw-Emblem $g ($x0 + $ew / 2) 116 74
$tx = $x0 + $ew + $gap - $mp.GetBounds().X
Title $g $title $tx 58 84 '#f3ead6' 12 'Near'
Title $g 'C H R O N O   D E F E N S E' ($tx + 4) 160 30 '#d9a441' 5 'Near'
$g.Dispose(); $bmp.Save((Join-Path $out 'banner-960x260.png'), [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
Write-Host '  -> banner-960x260.png'

# --- Background: darkened gameplay frame tinted toward the page color ---
$W = 1920; $H = 1200
$img = [System.Drawing.Image]::FromFile($Frame)
$bmp = New-Object System.Drawing.Bitmap $W, $H
$g = New-G $bmp
$s = [Math]::Max($W / $img.Width, $H / $img.Height); $dw = $img.Width * $s; $dh = $img.Height * $s
$g.DrawImage($img, [float](($W - $dw) / 2), [float](($H - $dh) / 2), [float]$dw, [float]$dh); $img.Dispose()
$g.FillRectangle((B '#2a211a' 170), 0, 0, $W, $H)
# soft vignette
$vp = New-Object System.Drawing.Drawing2D.GraphicsPath
$vp.AddEllipse([float](-$W * 0.25), [float](-$H * 0.25), [float]($W * 1.5), [float]($H * 1.5))
$vb = New-Object System.Drawing.Drawing2D.PathGradientBrush $vp
$vb.CenterColor = C '#000000' 0; $vb.SurroundColors = @((C '#000000' 170))
$g.FillRectangle($vb, 0, 0, $W, $H)
$g.Dispose(); $bmp.Save((Join-Path $out 'background-1920x1200.jpg'), [System.Drawing.Imaging.ImageFormat]::Jpeg); $bmp.Dispose()
Write-Host '  -> background-1920x1200.jpg'
