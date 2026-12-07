# Prepara o YTCutter num PC novo: baixa o yt-dlp e o cjxl, instala o que faltar, compila e cria o atalho.
#   powershell -ExecutionPolicy Bypass -File .\setup.ps1
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$bin = Join-Path $root 'bin'
New-Item -ItemType Directory -Force $bin | Out-Null

function Test-Tool([string]$name) {
  (Test-Path (Join-Path $bin "$name.exe")) -or [bool](Get-Command $name -ErrorAction SilentlyContinue)
}

if (-not (Test-Tool 'yt-dlp')) {
  Write-Host '  baixando yt-dlp...'
  Invoke-WebRequest 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe' -OutFile (Join-Path $bin 'yt-dlp.exe') -UseBasicParsing
}

# o build "full" do Gyan traz o libjxl (JPEG XL); o "essentials" não garante
if (-not (Test-Tool 'ffmpeg')) {
  Write-Host '  instalando ffmpeg (winget)...'
  winget install -e --id Gyan.FFmpeg --accept-source-agreements --accept-package-agreements
}
if (-not (Test-Tool 'node')) {
  Write-Host '  instalando Node LTS (winget)...'
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
}

# cjxl (opcional): converte JPEG em JPEG XL sem perda e de forma reversível
if (-not (Test-Tool 'cjxl')) {
  Write-Host '  baixando cjxl (libjxl)...'
  $zip = Join-Path $env:TEMP 'jxl-x64-windows-static.zip'
  $tmp = Join-Path $env:TEMP 'ytcutter-libjxl'
  Invoke-WebRequest 'https://github.com/libjxl/libjxl/releases/latest/download/jxl-x64-windows-static.zip' -OutFile $zip -UseBasicParsing
  New-Item -ItemType Directory -Force $tmp | Out-Null
  tar -xf $zip -C $tmp   # o zip usa um método que o Expand-Archive não lê
  Get-ChildItem $tmp -Recurse -Filter cjxl.exe | Select-Object -First 1 | Copy-Item -Destination $bin
  Remove-Item $zip, $tmp -Recurse -Force
}

# o winget pode ter acabado de instalar o Node: recarrega o PATH desta janela
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')

# interface (React): instala dependências e compila para distWrite-Host '  compilando a interface...'
Push-Location $root
npm install --no-audit --no-fund
npm run build
Pop-Location

& (Join-Path $root 'build.ps1') -Atalho
Write-Host ''
Write-Host '  Tudo pronto. Abra pelo atalho YTCutter na Área de Trabalho.'
Write-Host '  Se o winget instalou algo agora, feche e abra o atalho de novo para o PATH valer.'
