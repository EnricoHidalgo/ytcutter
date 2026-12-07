'use strict';
// YTCutter — servidor local: rotas HTTP, arquivos estáticos (dist/) e arranque.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { DIST, CACHE_DIR, DRAFT_DIR, ROOT, BIN, BINS, TOOLS, checkTools, outDir, setOutDir, knownDirs } = require('./tools');
const { fetchInfo } = require('./youtube');
const media = require('./media');
const jobs = require('./jobs');

const PORT = Number(process.env.PORT || 8787);

function sendJson(res, code, obj) {
  const body = Buffer.from(JSON.stringify(obj));
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': body.length });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 1e6) { reject(new Error('corpo grande demais')); req.destroy(); } });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (_) { reject(new Error('JSON inválido')); } });
    req.on('error', reject);
  });
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.png': 'image/png',
  '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.gif': 'image/gif', '.jxl': 'image/jxl',
};

function serveFile(req, res, file, { download = false, cache = 'no-store' } = {}) {
  let st;
  try { st = fs.statSync(file); } catch (_) { return sendJson(res, 404, { error: 'arquivo não encontrado' }); }
  const headers = { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': cache };
  if (download) headers['Content-Disposition'] = "attachment; filename*=UTF-8''" + encodeURIComponent(path.basename(file));
  const m = (req.headers.range || '').match(/bytes=(\d*)-(\d*)/);
  if (m) {
    const start = m[1] ? parseInt(m[1], 10) : 0;
    const end = m[2] ? parseInt(m[2], 10) : st.size - 1;
    if (start < st.size && end < st.size && start <= end) {
      headers['Content-Range'] = `bytes ${start}-${end}/${st.size}`;
      headers['Content-Length'] = end - start + 1;
      res.writeHead(206, headers);
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
  }
  headers['Content-Length'] = st.size;
  res.writeHead(200, headers);
  fs.createReadStream(file).pipe(res);
}

// só serve/abre arquivos dentro das pastas do app
function allowedFile(p) {
  if (!p) return null;
  const abs = path.resolve(p);
  const ok = [outDir(), ...knownDirs, CACHE_DIR, DRAFT_DIR].some(root => {
    const rel = path.relative(path.resolve(root), abs);
    return rel && !rel.startsWith('..') && !path.isAbsolute(rel);
  });
  return ok ? abs : null;
}

function serveApp(req, res, route) {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('A interface ainda não foi compilada. Rode "npm install" e "npm run build" na pasta do YTCutter.');
  }
  const rel = path.normalize(decodeURIComponent(route)).replace(/^([\\/])+/, '');
  const file = path.join(DIST, rel);
  if (rel && file.startsWith(DIST) && fs.existsSync(file) && fs.statSync(file).isFile()) {
    return serveFile(req, res, file, { cache: rel.startsWith('assets') ? 'max-age=31536000, immutable' : 'no-store' });
  }
  serveFile(req, res, path.join(DIST, 'index.html'));
}

const routes = {
  'GET /api/env': (req, res) => sendJson(res, 200, { outDir: outDir(), tools: TOOLS }),
  'POST /api/config': async (req, res) => {
    const b = await readBody(req);
    try { sendJson(res, 200, { outDir: setOutDir(b.outDir) }); } catch (e) { sendJson(res, 400, { error: e.message }); }
  },
  // seletor de pasta nativo, para quando a interface está num navegador comum
  // (na janela do YTCutter.exe a própria janela abre o seletor)
  'POST /api/pick-folder': async (req, res) => {
    const exe = process.env.YTCUTTER_EXE || path.join(ROOT, 'YTCutter.exe');
    if (!fs.existsSync(exe)) return sendJson(res, 501, { error: 'Compile o YTCutter.exe (build.ps1) para escolher a pasta.' });
    const p = spawn(exe, ['--pick-folder', outDir()]);
    let out = '';
    p.stdout.on('data', d => (out += d));
    p.on('close', () => sendJson(res, 200, { path: out.trim() || null }));
  },
  'POST /api/save': async (req, res) => {
    const abs = allowedFile((await readBody(req)).path);
    if (!abs || !fs.existsSync(abs) || !abs.startsWith(DRAFT_DIR)) return sendJson(res, 404, { error: 'Esse rascunho não existe mais. Gere de novo.' });
    sendJson(res, 200, jobs.saveDraft(abs));
  },
  // abre no programa padrão do Windows (ex.: visualizador de fotos para JPEG XL)
  'POST /api/open': async (req, res) => {
    const abs = allowedFile((await readBody(req)).path);
    if (!abs || !fs.existsSync(abs)) return sendJson(res, 404, { error: 'Esse arquivo não existe mais.' });
    spawn('explorer.exe', [abs], { detached: true, stdio: 'ignore' }).unref();
    sendJson(res, 200, { ok: true });
  },
  'POST /api/info': async (req, res) => sendJson(res, 200, await fetchInfo((await readBody(req)).url)),
  'POST /api/upload': async (req, res) => {
    try { sendJson(res, 200, await media.saveUpload(req, decodeURIComponent(req.headers['x-name'] || 'arquivo'))); }
    catch (e) { sendJson(res, 400, { error: e.message }); }
  },
  'GET /api/thumb': (req, res, u) => media.streamThumb(res, req, u.searchParams.get('m'), Math.max(0, Number(u.searchParams.get('t')) || 0), Number(u.searchParams.get('h')) || 88),
  'POST /api/export': async (req, res) => sendJson(res, 200, { jobId: jobs.start('export', await readBody(req)) }),
  'POST /api/images': async (req, res) => sendJson(res, 200, { jobId: jobs.start('images', await readBody(req)) }),
  'GET /api/job': (req, res, u) => {
    const job = jobs.jobs.get(u.searchParams.get('id'));
    if (!job) return sendJson(res, 404, { error: 'trabalho desconhecido' });
    sendJson(res, 200, jobs.view(job));
  },
  'POST /api/cancel': async (req, res) => { jobs.cancel((await readBody(req)).id); sendJson(res, 200, { ok: true }); },
  'GET /api/file': (req, res, u) => {
    const abs = allowedFile(u.searchParams.get('p'));
    if (!abs) return sendJson(res, 403, { error: 'caminho não permitido' });
    serveFile(req, res, abs, { download: u.searchParams.get('dl') === '1' });
  },
  'POST /api/reveal': async (req, res) => {
    const b = await readBody(req);
    // sem windowsHide: com ele o Explorer abre a janela escondida
    if (b.dir) { spawn('explorer.exe', [outDir()], { detached: true, stdio: 'ignore' }).unref(); return sendJson(res, 200, { ok: true }); }
    const abs = allowedFile(b.path);
    if (!abs || !fs.existsSync(abs)) return sendJson(res, 404, { error: 'Esse arquivo não existe mais.' });
    spawn('explorer.exe', ['/select,', abs], { detached: true, stdio: 'ignore' }).unref();
    sendJson(res, 200, { ok: true });
  },
};

async function handler(req, res) {
  const u = new URL(req.url, 'http://localhost');
  const fn = routes[req.method + ' ' + u.pathname];
  try {
    if (fn) return await fn(req, res, u);
    if (u.pathname.startsWith('/api/')) return sendJson(res, 404, { error: 'rota não encontrada' });
    if (req.method === 'GET') return serveApp(req, res, u.pathname);
    sendJson(res, 405, { error: 'método não permitido' });
  } catch (e) {
    sendJson(res, 500, { error: e.message || String(e) });
  }
}

function banner(port) {
  const mark = ok => (ok ? 'ok     ' : 'falta  ');
  console.log('\n  ytcutter     http://localhost:' + port);
  console.log('  salvando em  ' + outDir() + '\n');
  console.log('  ' + mark(TOOLS.ytdlp) + 'yt-dlp    ' + BINS.ytdlp);
  console.log('  ' + mark(TOOLS.ffmpeg) + 'ffmpeg    ' + BINS.ffmpeg);
  console.log('  ' + mark(TOOLS.ffprobe) + 'ffprobe   ' + BINS.ffprobe);
  console.log('  ' + mark(TOOLS.jxl) + 'JPEG XL   (libjxl no ffmpeg)');
  console.log('  ' + mark(TOOLS.cjxl) + 'cjxl      (opcional: JPEG → JXL sem perda)\n');
  if (!TOOLS.ffmpeg || !TOOLS.ffprobe) console.log('  Sem ffmpeg/ffprobe nada funciona. Ponha os .exe em ' + BIN + '\n');
  console.log('  Feche esta janela ou aperte Ctrl+C para parar.\n');
}

function openBrowser(url) {
  try { spawn(process.env.COMSPEC || 'cmd.exe', ['/c', 'start', '', url], { windowsHide: true, detached: true, stdio: 'ignore' }).unref(); } catch (_) {}
}

function listen(port, triesLeft) {
  const srv = http.createServer(handler);
  srv.once('error', e => {
    if (e.code === 'EADDRINUSE' && triesLeft > 0) { console.log('  porta ' + port + ' ocupada, tentando ' + (port + 1)); return listen(port + 1, triesLeft - 1); }
    console.error('\n  ' + e.message + '\n'); process.exit(1);
  });
  srv.listen(port, '127.0.0.1', async () => {
    await checkTools();
    banner(port);
    // o YTCutter.exe espera este arquivo para saber em que porta abrir
    const i = process.argv.indexOf('--port-file');
    if (i > 0 && process.argv[i + 1]) fs.writeFileSync(process.argv[i + 1], String(port));
    if (process.argv.includes('--open')) openBrowser('http://localhost:' + port);
  });
}

listen(PORT, 12);
