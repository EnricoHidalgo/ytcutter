# Compila o YTCutter.exe (janela do app) com o csc.exe que já vem no Windows.
#   .\build.ps1           compila
#   .\build.ps1 -Atalho   compila e cria o atalho na Área de Trabalho
param([switch]$Atalho)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$ico = Join-Path $root 'launcher\icon.ico'
$exe = Join-Path $root 'YTCutter.exe'

if (-not (Test-Path $ico)) { & (Join-Path $root 'launcher\make-icon.ps1') -Out $ico }

# SDK do WebView2 (3 DLLs do pacote NuGet oficial da Microsoft)
$lib = Join-Path $root 'launcher\lib'
$need = 'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll'
if ($need | Where-Object { -not (Test-Path (Join-Path $lib $_)) }) {
  Write-Host '  baixando o SDK do WebView2...'
  New-Item -ItemType Directory -Force $lib | Out-Null
  $ver = '1.0.4370.26'
  $pkg = Join-Path $env:TEMP "webview2.$ver.nupkg"
  Invoke-WebRequest "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$ver/microsoft.web.webview2.$ver.nupkg" -OutFile $pkg -UseBasicParsing
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip = [IO.Compression.ZipFile]::OpenRead($pkg)
  $want = 'lib/net462/Microsoft.Web.WebView2.Core.dll', 'lib/net462/Microsoft.Web.WebView2.WinForms.dll', 'runtimes/win-x64/native/WebView2Loader.dll'
  foreach ($e in $zip.Entries) { if ($want -contains $e.FullName) { [IO.Compression.ZipFileExtensions]::ExtractToFile($e, (Join-Path $lib $e.Name), $true) } }
  $zip.Dispose(); Remove-Item $pkg
}

$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { throw 'csc.exe do .NET Framework 4 não encontrado.' }

# se o lançador estiver aberto, o exe fica travado
Get-Process YTCutter -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe } | ForEach-Object { throw 'Feche o YTCutter (ícone da bandeja > Sair) antes de compilar.' }

& $csc /nologo /codepage:65001 /target:winexe /optimize+ "/win32icon:$ico" "/out:$exe" `
  /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll `
  "/r:$lib\Microsoft.Web.WebView2.Core.dll" "/r:$lib\Microsoft.Web.WebView2.WinForms.dll" `
  (Join-Path $root 'launcher\YTCutter.cs')
if ($LASTEXITCODE) { throw 'A compilação falhou.' }
Write-Host "  pronto: $exe"

if ($Atalho) {
  $lnkPath = Join-Path ([Environment]::GetFolderPath('Desktop')) 'YTCutter.lnk'
  $sh = New-Object -ComObject WScript.Shell
  $lnk = $sh.CreateShortcut($lnkPath)
  $lnk.TargetPath = $exe
  $lnk.WorkingDirectory = $root
  $lnk.IconLocation = "$exe,0"
  $lnk.Description = 'Cortar vídeos e gerar MP4, MP3, GIF e JPEG XL'
  $lnk.Save()
  Write-Host "  atalho: $lnkPath"
}

