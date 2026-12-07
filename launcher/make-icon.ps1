# Gera launcher\icon.ico (16 a 256 px, PNG dentro do ICO) desenhando o símbolo do YTCutter.
param([string]$Out = (Join-Path $PSScriptRoot 'icon.ico'))
Add-Type -AssemblyName System.Drawing

function New-Frame([int]$size) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.ScaleTransform($size / 256, $size / 256)

  # fundo: mesa de projeção
  $bg = New-Object System.Drawing.Drawing2D.GraphicsPath
  $r = 52
  $bg.AddArc(0, 0, $r, $r, 180, 90); $bg.AddArc(256 - $r, 0, $r, $r, 270, 90)
  $bg.AddArc(256 - $r, 256 - $r, $r, $r, 0, 90); $bg.AddArc(0, 256 - $r, $r, $r, 90, 90); $bg.CloseFigure()
  $g.FillPath((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(34, 38, 42))), $bg)

  # tira de filme em amarelo (a seleção) com perfurações
  $yellow = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(241, 186, 44))
  $dark = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(34, 38, 42))
  $g.FillRectangle($yellow, 24, 72, 208, 112)
  if ($size -ge 32) {
    for ($x = 34; $x -lt 226; $x += 30) { $g.FillRectangle($dark, $x, 80, 14, 14); $g.FillRectangle($dark, $x, 162, 14, 14) }
  }

  # o corte
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(224, 71, 47)), 22
  $pen.StartCap = 'Round'; $pen.EndCap = 'Round'
  $g.DrawLine($pen, 52, 214, 204, 42)
  $g.Dispose()
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  , $ms.ToArray()
}

$sizes = 16, 24, 32, 48, 64, 128, 256
$pngs = $sizes | ForEach-Object { , (New-Frame $_) }
$fs = [System.IO.File]::Create($Out)
$w = New-Object System.IO.BinaryWriter $fs
$w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $s = $sizes[$i]; $len = $pngs[$i].Length
  $w.Write([byte]($s % 256)); $w.Write([byte]($s % 256)); $w.Write([byte]0); $w.Write([byte]0)
  $w.Write([uint16]1); $w.Write([uint16]32); $w.Write([uint32]$len); $w.Write([uint32]$offset)
  $offset += $len
}
foreach ($p in $pngs) { $w.Write($p) }
$w.Close()
Write-Host "  ícone gerado: $Out"
