# Gera release\YTCutter-Setup.exe: compila tudo, junta com os binários e embute num instalador.
#   powershell -ExecutionPolicy Bypass -File .\release.ps1
# Depois é só anexar o YTCutter-Setup.exe numa Release do GitHub.
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$out = Join-Path $root 'release'
$stage = Join-Path $out 'stage'

Write-Host '  1/5 compilando a interface...'
Push-Location $root
npm run build --silent
if ($LASTEXITCODE) { throw 'npm run build falhou.' }
Pop-Location

Write-Host '  2/5 compilando o YTCutter.exe...'
& (Join-Path $root 'build.ps1')

Write-Host '  3/5 juntando os arquivos...'
if (Test-Path $out) { Remove-Item $out -Recurse -Force }
New-Item -ItemType Directory -Force (Join-Path $stage 'bin'), (Join-Path $stage 'launcher\lib') | Out-Null
Copy-Item (Join-Path $root 'YTCutter.exe'), (Join-Path $root 'server.js') $stage
Copy-Item (Join-Path $root 'server') $stage -Recurse
Copy-Item (Join-Path $root 'dist') $stage -Recurse
Copy-Item (Join-Path $root 'launcher\lib\*.dll') (Join-Path $stage 'launcher\lib')

# binários: os da pasta bin\, ou os do PATH
function Find-Tool([string]$name) {
  $local = Join-Path $root "bin\$name.exe"
  if (Test-Path $local) { return $local }
  $cmd = Get-Command $name -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  throw "Não achei $name.exe (nem em bin\ nem no PATH)."
}
foreach ($t in 'node', 'ffmpeg', 'ffprobe', 'yt-dlp') { Copy-Item (Find-Tool $t) (Join-Path $stage "bin\$t.exe") }
$cjxl = Join-Path $root 'bin\cjxl.exe'
if (Test-Path $cjxl) { Copy-Item $cjxl (Join-Path $stage 'bin') }
Copy-Item (Join-Path $root 'launcher\THIRD-PARTY.txt') $stage

Write-Host '  4/5 compactando...'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = Join-Path $out 'app.zip'
[IO.Compression.ZipFile]::CreateFromDirectory($stage, $zip, [IO.Compression.CompressionLevel]::Optimal, $false)

Write-Host '  5/5 gerando o instalador...'
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$setup = Join-Path $out 'YTCutter-Setup.exe'
& $csc /nologo /codepage:65001 /target:winexe /optimize+ "/win32icon:$(Join-Path $root 'launcher\icon.ico')" "/out:$setup" `
  "/resource:$zip,app.zip" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll `
  (Join-Path $root 'launcher\Setup.cs')
if ($LASTEXITCODE) { throw 'A compilação do instalador falhou.' }

Remove-Item $stage -Recurse -Force
Remove-Item $zip
$mb = [math]::Round((Get-Item $setup).Length / 1MB)
Write-Host ''
Write-Host "  pronto: $setup ($mb MB)"
Write-Host '  Anexe esse arquivo numa Release do GitHub (o site baixa sempre o da Release mais recente).'
