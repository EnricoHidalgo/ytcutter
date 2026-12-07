'use strict';
// Caminhos, binários externos e execução de processos.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = path.join(__dirname, '..');
const BIN = path.join(ROOT, 'bin');
const DIST = path.join(ROOT, 'dist');

const CACHE_DIR = path.join(os.tmpdir(), 'ytcutter-cache');
const UP_DIR = path.join(os.tmpdir(), 'ytcutter-uploads');
const DRAFT_DIR = path.join(os.tmpdir(), 'ytcutter-drafts'); // gerados e ainda não salvos
fs.mkdirSync(CACHE_DIR, { recursive: true });
for (const d of [UP_DIR, DRAFT_DIR]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }

// ---------- configuração (pasta de saída) ----------
const CONFIG_DIR = path.join(process.env.LOCALAPPDATA || os.homedir(), 'YTCutter');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');
const DEFAULT_OUT = process.env.YTCUT_OUT || path.join(os.homedir(), 'Downloads', 'YTCutter');
const config = (() => { try { return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); } catch (_) { return {}; } })();
// pastas já usadas nesta e em outras sessões: os arquivos antigos continuam acessíveis
const knownDirs = new Set([DEFAULT_OUT, ...(config.pastDirs || [])]);

function outDir() {
  const d = config.outDir && fs.existsSync(config.outDir) ? config.outDir : DEFAULT_OUT;
  fs.mkdirSync(d, { recursive: true });
  return d;
}
function setOutDir(dir) {
  const abs = path.resolve(String(dir || ''));
  if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) throw new Error('Essa pasta não existe.');
  fs.accessSync(abs, fs.constants.W_OK);
  knownDirs.add(abs);
  config.outDir = abs;
  config.pastDirs = [...knownDirs].slice(-20);
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
  return abs;
}
outDir();

// variável de ambiente → bin\ → pasta do app → PATH
function findBin(envVar, name) {
  if (process.env[envVar]) return process.env[envVar];
  for (const p of [path.join(BIN, name + '.exe'), path.join(ROOT, name + '.exe')]) {
    try { fs.accessSync(p); return p; } catch (_) {}
  }
  return name;
}

const BINS = {
  ytdlp: findBin('YTDLP', 'yt-dlp'),
  ffmpeg: findBin('FFMPEG', 'ffmpeg'),
  ffprobe: findBin('FFPROBE', 'ffprobe'),
  cjxl: findBin('CJXL', 'cjxl'),
};
const TOOLS = { ytdlp: false, ffmpeg: false, ffprobe: false, jxl: false, cjxl: false };

function run(cmd, args, opts = {}) {
  const { onLine, timeout = 0, onSpawn } = opts;
  return new Promise((resolve, reject) => {
    let child;
    try { child = spawn(cmd, args, { windowsHide: true }); }
    catch (e) { return reject(new Error('não consegui executar ' + cmd + ': ' + e.message)); }
    if (onSpawn) onSpawn(child);
    let stdout = '', stderr = '', timer = null;

    const feed = (chunk, which) => {
      const s = String(chunk);
      if (which === 'out') stdout += s;
      else { stderr += s; if (stderr.length > 20000) stderr = stderr.slice(-10000); }
      if (onLine) for (const line of s.split(/\r?\n|\r/)) if (line.trim()) { try { onLine(line); } catch (_) {} }
    };
    child.stdout.on('data', c => feed(c, 'out'));
    child.stderr.on('data', c => feed(c, 'err'));
    child.on('error', e => {
      if (timer) clearTimeout(timer);
      reject(new Error(e.code === 'ENOENT' ? 'não encontrei "' + cmd + '".' : e.message));
    });
    child.on('close', (code, signal) => {
      if (timer) clearTimeout(timer);
      if (code === 0) return resolve({ stdout, stderr });
      if (signal || child.killedByUser) return reject(Object.assign(new Error('cancelado'), { cancelled: true }));
      const tail = (stderr || stdout || '').trim().split(/\r?\n/).filter(l => !/^\w+=/.test(l)).slice(-6).join('\n');
      reject(new Error(tail || path.basename(cmd) + ' terminou com código ' + code));
    });
    if (timeout > 0) timer = setTimeout(() => { try { child.kill(); } catch (_) {} }, timeout);
  });
}

async function checkTools() {
  const ask = async (cmd, args) => { try { return (await run(cmd, args, { timeout: 15000 })).stdout || ' '; } catch (_) { return null; } };
  const enc = await ask(BINS.ffmpeg, ['-hide_banner', '-encoders']);
  Object.assign(TOOLS, {
    ytdlp: !!(await ask(BINS.ytdlp, ['--version'])),
    ffmpeg: !!enc,
    ffprobe: !!(await ask(BINS.ffprobe, ['-version'])),
    jxl: !!enc && /libjxl_anim/.test(enc),
    cjxl: !!(await ask(BINS.cjxl, ['--version'])),
  });
  return TOOLS;
}

module.exports = { ROOT, BIN, DIST, CACHE_DIR, UP_DIR, DRAFT_DIR, BINS, TOOLS, run, checkTools, outDir, setOutDir, knownDirs };
