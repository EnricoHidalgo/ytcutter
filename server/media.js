'use strict';
// Arquivos enviados pela interface: gravação, leitura com ffprobe e miniaturas.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { randomUUID } = require('crypto');
const { BINS, UP_DIR, run } = require('./tools');

const uploads = new Map(); // mid -> { path, name, size, info }

async function probe(file) {
  const { stdout } = await run(BINS.ffprobe, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file], { timeout: 30000 });
  const j = JSON.parse(stdout);
  const v = (j.streams || []).find(s => s.codec_type === 'video');
  const a = (j.streams || []).find(s => s.codec_type === 'audio');
  if (!v && !a) throw new Error('Esse arquivo não tem vídeo, imagem nem áudio que o ffmpeg reconheça.');
  const rate = s => { const [x, y] = String(s || '0/1').split('/').map(Number); return y ? x / y : 0; };
  let fps = v ? rate(v.avg_frame_rate) || rate(v.r_frame_rate) : 0;
  if (fps > 240) fps = rate(v.r_frame_rate);
  const duration = Number(j.format.duration) || 0;
  const fmt = j.format.format_name || '';
  // imagem = um quadro só; GIF/APNG animado conta como vídeo
  const frames = Number(v && v.nb_frames) || 0;
  const isImage = !!v && (!(duration > 0.05) || frames === 1 || (/image2|_pipe$/.test(fmt) && !/apng|gif/.test(fmt)));
  let rot = 0;
  if (v) {
    for (const sd of v.side_data_list || []) if (sd.rotation != null) rot = Number(sd.rotation);
    if (v.tags && v.tags.rotate) rot = Number(v.tags.rotate);
  }
  const swap = Math.abs(rot) % 180 === 90;
  return {
    width: v ? (swap ? v.height : v.width) : 0,
    height: v ? (swap ? v.width : v.height) : 0,
    fps: Math.round(fps * 1000) / 1000,
    duration: isImage ? 0 : duration,
    isImage,
    hasVideo: !!v,
    hasAudio: !!a,
    codec: v ? v.codec_name : a.codec_name,
    alpha: !!v && /yuva|rgba|argb|bgra|abgr|ya8|ya16|pal8|gbrap/.test(v.pix_fmt || ''),
  };
}

async function saveUpload(req, name) {
  const mid = randomUUID().slice(0, 12);
  const ext = path.extname(name).toLowerCase().replace(/[^.\w]/g, '') || '.bin';
  const file = path.join(UP_DIR, mid + ext);
  await new Promise((ok, fail) => {
    const w = fs.createWriteStream(file);
    req.pipe(w); w.on('finish', ok); w.on('error', fail); req.on('error', fail);
  });
  try {
    const info = await probe(file);
    const size = fs.statSync(file).size;
    uploads.set(mid, { path: file, name, size, info });
    return { mid, name, size, ...info };
  } catch (e) {
    fs.rm(file, { force: true }, () => {});
    throw e;
  }
}

// um quadro em JPEG, direto no response
function streamThumb(res, req, mid, t, height = 88) {
  const m = uploads.get(mid);
  if (!m || !m.info.hasVideo) { res.writeHead(404); return res.end(); }
  const p = spawn(BINS.ffmpeg, ['-v', 'error', ...(m.info.isImage ? [] : ['-ss', String(t)]), '-i', m.path, '-frames:v', '1',
    '-vf', `scale=-2:${height}`, '-q:v', '6', '-f', 'image2pipe', '-c:v', 'mjpeg', 'pipe:1'], { windowsHide: true });
  res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'max-age=3600' });
  p.stdout.pipe(res);
  req.on('close', () => { try { p.kill(); } catch (_) {} });
}

module.exports = { uploads, probe, saveUpload, streamThumb };
