'use strict';
// Tudo que fala com o YouTube passa pelo yt-dlp.
const fs = require('fs');
const path = require('path');
const { BINS, CACHE_DIR, run } = require('./tools');

const ID_RE = /(?:v=|\/shorts\/|youtu\.be\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/;
const PCT_RE = /\[download\]\s+([\d.]+)%/;

function extractId(input) {
  const raw = String(input || '').trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(raw)) return raw;
  const m = raw.match(ID_RE);
  return m ? m[1] : null;
}
const watchUrl = id => 'https://www.youtube.com/watch?v=' + id;
const formatSelector = h => h
  ? `bestvideo[height<=${h}]+bestaudio/best[height<=${h}]/best`
  : 'bestvideo+bestaudio/best';

async function fetchInfo(url) {
  const id = extractId(url);
  if (!id) throw new Error('Não reconheci esse link. Cole uma URL do YouTube ou o ID de 11 caracteres.');
  const { stdout } = await run(BINS.ytdlp, ['--dump-single-json', '--no-playlist', '--no-warnings', watchUrl(id)], { timeout: 90000 });
  const info = JSON.parse(stdout);
  const vids = (info.formats || []).filter(f => f.vcodec && f.vcodec !== 'none' && f.height);
  const heights = [...new Set(vids.map(f => f.height))].sort((a, b) => b - a);
  const best = vids.sort((a, b) => (b.height - a.height) || ((b.fps || 0) - (a.fps || 0)))[0] || {};
  return {
    id,
    title: info.title || id,
    duration: Number(info.duration) || 0,
    uploader: info.uploader || info.channel || '',
    thumbnail: info.thumbnail || '',
    heights,
    width: info.width || best.width || 1920,
    height: info.height || best.height || 1080,
    fps: info.fps || best.fps || 30,
  };
}

async function directUrls(id, fmt) {
  const { stdout } = await run(BINS.ytdlp, ['-f', fmt, '-g', '--no-playlist', '--no-warnings', watchUrl(id)], { timeout: 90000 });
  return stdout.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
}

function cachedFile(prefix) {
  try {
    const hit = fs.readdirSync(CACHE_DIR).find(f => f.startsWith(prefix + '.') && !/\.part$|\.ytdl$/.test(f));
    return hit ? path.join(CACHE_DIR, hit) : null;
  } catch (_) { return null; }
}

// baixa o vídeo inteiro uma vez e guarda em cache (plano B quando o corte direto falha)
async function ensureFullStream(id, height, { onProgress, onSpawn }) {
  const prefix = id + '-v' + (height || 'best');
  const hit = cachedFile(prefix);
  if (hit) return hit;
  await run(BINS.ytdlp, ['-f', formatSelector(height), '--no-playlist', '--newline', '-o', path.join(CACHE_DIR, prefix + '.%(ext)s'), watchUrl(id)], {
    onLine: l => { const m = l.match(PCT_RE); if (m) onProgress(parseFloat(m[1]) / 100); },
    onSpawn, timeout: 3600000,
  });
  const made = cachedFile(prefix);
  if (!made) throw new Error('O download terminou mas o arquivo não apareceu no cache.');
  return made;
}

// vídeo/áudio inteiro sem mexer na imagem: o yt-dlp entrega pronto
async function downloadWhole(id, mode, height, out, { onProgress, onSpawn }) {
  const args = mode === 'mp3'
    ? ['-f', 'bestaudio/best', '-x', '--audio-format', 'mp3', '--audio-quality', '0']
    : ['-f', formatSelector(height), '--merge-output-format', 'mp4'];
  await run(BINS.ytdlp, [...args, '--no-playlist', '--newline', '-o', out.replace(/\.(mp3|mp4)$/, '.%(ext)s'), watchUrl(id)], {
    onLine: l => { const m = l.match(PCT_RE); if (m) onProgress(parseFloat(m[1]) / 100); },
    onSpawn, timeout: 3600000,
  });
}

module.exports = { extractId, fetchInfo, directUrls, ensureFullStream, downloadWhole, formatSelector };
