# YTCutter

Ferramenta local para Windows com três partes:

- **Baixar:** vídeo (MP4) ou só o áudio (MP3) do YouTube, inteiro ou um trecho exato.
- **GIF e JPEG XL:** transforma um trecho de vídeo (do PC ou do YouTube) em GIF ou JPEG XL animado. Tem timeline com zoom, recorte de área, paleta de cores por quadro, até 50 fps no GIF e ajuste de cor.
- **Imagens → JPEG XL:** converte fotos, prints, PNG, WebP e GIF animado em lote e mostra quanto espaço economizou. Com o `cjxl`, o JPEG vira JPEG XL sem perder nada e de forma reversível.

Tudo roda na sua máquina: um servidor Node pequeno chama `yt-dlp`, `ffmpeg` e `cjxl`, e a interface em React abre numa janela própria do YTCutter (WebView2, o motor do Edge que já vem no Windows). Tem tema claro e escuro, e você escolhe a pasta onde salvar.

No GIF/JPEG XL e nas imagens, gerar só cria uma prévia. O arquivo vai para a pasta quando você clica em **Salvar**. Na seção Baixar, baixar já salva.

## Instalar (Windows 10/11)

```powershell
git clone https://github.com/EnricoHidalgo/ytcutter.git
cd ytcutter
powershell -ExecutionPolicy Bypass -File .\setup.ps1
```

O `setup.ps1` faz o seguinte:
- baixa o `yt-dlp` e o `cjxl` para `bin\`;
- instala pelo winget o que faltar: o ffmpeg (build *full*, que tem JPEG XL) e o Node;
- compila a interface com `npm install` e `npm run build`;
- compila o `YTCutter.exe` e cria o atalho na Área de Trabalho.

Só pra recompilar o lançador: `.\build.ps1` (ou `.\build.ps1 -Atalho`). Ele usa o `csc.exe` que já vem no Windows, sem precisar de Visual Studio.

## Usar

Abra o **YTCutter** pelo atalho e, se quiser, fixe na barra de tarefas: a janela é do próprio app, então o ícone fica. Fechar a janela encerra tudo. Os arquivos vão para `Downloads\YTCutter` até você trocar a pasta na barra lateral. A escolha fica guardada em `%LOCALAPPDATA%\YTCutter\config.json`.

Se o runtime do WebView2 não existir no PC, o YTCutter abre no Chrome/Edge em modo app, com um ícone na bandeja para sair.

| Tecla | Faz |
|---|---|
| Espaço | toca / pausa |
| I / O | marca início / fim onde o vídeo está |
| ← / → | anda um quadro (Shift: 1 s) |
| [ / ] | pula para o início / fim do trecho |
| L | toca o trecho em loop |
| Alt + arrastar na timeline | cria um trecho novo |

Sem o lançador, também dá pra subir com `YTCutter.cmd` (deixa um terminal aberto) ou `node server.js --open`.

## Como funciona

```
YTCutter.exe ── sobe ──> node server.js ── chama ──> yt-dlp / ffmpeg / cjxl
     │                        │ serve
     └── janela WebView2 ──> http://localhost:8787  (dist/, compilado de web/)
```

```
server/            servidor HTTP sem dependências
  index.js         rotas e arquivos estáticos
  tools.js         caminhos, binários e execução de processos
  youtube.js       yt-dlp: informações, URLs diretas, download
  media.js         arquivos enviados: ffprobe e miniaturas
  jobs.js          fila: exportar trechos e converter imagens
  encode.js        o comando de cada formato (MP4, MP3, GIF, JPEG XL)
web/src/           interface em React
  sections/        Baixar, GIF e JPEG XL, Imagens → JPEG XL
  components/      editor (palco + recorte + timeline), barra lateral, peças de UI
  lib/             timeline, recorte e player (imperativos, embrulhados pelo Editor)
  hooks/ context/  trabalhos no servidor, fonte carregada, recentes
  styles/          tokens (cor de cada seção), base, estrutura, editor
launcher/          janela do app (C# + WebView2), ícone; o SDK do WebView2 vai para launcher/lib
site/              site de apresentação (HTML/CSS/JS estático, PT/EN)
```

Para mexer na interface: `npm run server` num terminal e `npm run dev` noutro (Vite em http://localhost:5173, com as chamadas `/api` indo pro servidor). Para gerar a versão final: `npm run build`.

No YouTube, o corte é exato: `yt-dlp -g` entrega a URL direta e o ffmpeg busca nela com `-ss`/`-t` antes do `-i`. Se isso falhar (live, vídeo restrito), o vídeo inteiro é baixado uma vez para o cache e cortado dali.

O servidor procura cada programa nesta ordem: variável de ambiente (`YTDLP`, `FFMPEG`, `FFPROBE`, `CJXL`), `bin\` e por último o PATH. Porta: `PORT` (padrão 8787, e tenta a próxima se estiver ocupada). Pasta de saída: `YTCUT_OUT`.

Vale atualizar o yt-dlp de vez em quando (`bin\yt-dlp.exe -U`), porque o YouTube muda e ele precisa acompanhar.

## Site

O site de apresentação fica em `site/` e é estático, sem build. Para ver localmente: `python -m http.server 5500` dentro de `site/`. Na Vercel, crie o projeto apontando o *Root Directory* para `site`.

Antes de publicar, edite as duas linhas do topo de `site/main.js`: o usuário/repositório do GitHub e o nome do instalador anexado às Releases. O botão de download aponta para `releases/latest/download/<instalador>`.

## Publicar uma versão

```powershell
powershell -ExecutionPolicy Bypass -File .elease.ps1
```

O script compila a interface e o `YTCutter.exe`, junta os programas da pasta `bin\` (Node, FFmpeg, yt-dlp) e gera `release\YTCutter-Setup.exe`, com uns 225 MB. Esse instalador funciona sem internet e não pede administrador. Ele instala em `%LOCALAPPDATA%\Programs\YTCutter`, cria os atalhos e aparece em Configurações > Aplicativos para desinstalar. Para instalar sem janela, use `YTCutter-Setup.exe /S`.

No GitHub, vá em **Releases > Draft a new release**, crie uma tag (ex.: `v2.0.0`), anexe o `YTCutter-Setup.exe` e publique. O botão do site baixa sempre o instalador da Release mais recente. Para isso funcionar, o repositório precisa ser público.

## Terceiros

Usa [yt-dlp](https://github.com/yt-dlp/yt-dlp) (Unlicense), [FFmpeg](https://ffmpeg.org) (GPL no build *full*), [libjxl](https://github.com/libjxl/libjxl) (BSD), [Node.js](https://nodejs.org), React e [Lucide](https://lucide.dev). Nenhum deles vai no repositório. Baixe só o que você tem direito de baixar.
