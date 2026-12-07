'use strict';
// Fila de trabalhos: exportar trechos (YouTube ou arquivo) e converter imagens para JPEG XL.
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const { BINS, TOOLS, DRAFT_DIR, run, outDir } = require('./tools');
const yt = require('./youtube');
const { uploads } = require('./media');
const enc = require('./encode');

const jobs = new Map();

function newJob(req) {
  const job = {
    id: randomUUID(), req, state: 'running', pct: 0, step: 'Preparando', part: 0, parts: 1,
    error: null, note: null, results: [], startedAt: Date.now(), child: null, cancelled: false,
  };
  jobs.set(job.id, job);
  for (const [k, v] of jobs) if (Date.now() - v.startedAt > 3600000) jobs.delete(k);
  return job;
}

// progresso geral = (parte atual + fração) / total
function step(job, label, frac) {
  if (label) job.step = label;
  if (typeof frac === 'number') job.pct = Math.min(99, ((job.part + Math.max(0, Math.min(1, frac))) / job.parts) * 100);
}
const hooks = job => ({ onSpawn: c => (job.child = c), onProgress: f => step(job, null, f) });

function cancel(id) {
  const job = jobs.get(id);
  if (!job || job.state !== 'running') return;
  job.cancelled = true;
  if (job.child) { job.child.killedByUser = true; try { job.child.kill(); } catch (_) {} }
}

function view(job) {
  return {
    state: job.state, pct: Math.round(job.pct * 10) / 10, step: job.step, part: job.part, parts: job.parts,
    error: job.error, note: job.note, results: job.results,
  };
}

function finish(job, e) {
  if (job.cancelled || (e && e.cancelled)) { job.state = 'cancelled'; job.step = 'Cancelado'; return; }
  if (e) { job.state = 'error'; job.error = e.message || String(e); job.step = 'Falhou'; return; }
  job.state = 'done'; job.pct = 100; job.step = 'Pronto';
}

// ---------- nomes ----------
const safeName = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-zA-Z0-9 ._-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 70) || 'clipe';
function stamp(sec) {
  const s = Math.max(0, Number(sec) || 0), m = Math.floor(s / 60);
  return m + 'm' + (s - m * 60).toFixed(1).padStart(4, '0').replace('.', 's');
}
function uniquePath(base, ext, dir = outDir()) {
  let p = path.join(dir, base + '.' + ext), n = 2;
  while (fs.existsSync(p)) p = path.join(dir, base + ' (' + (n++) + ').' + ext);
  return p;
}

// rascunho: cada trabalho ganha uma subpasta temporária e o nome final fica limpo
function targetDir(job) {
  if (!job.req.draft) return outDir();
  const d = path.join(DRAFT_DIR, job.id.slice(0, 8));
  fs.mkdirSync(d, { recursive: true });
  return d;
}

// move um rascunho para a pasta de saída (sem sobrescrever nada)
function saveDraft(file) {
  const { name, ext } = path.parse(file);
  const dest = uniquePath(name, ext.slice(1));
  try { fs.renameSync(file, dest); }
  catch (_) { fs.copyFileSync(file, dest); fs.unlinkSync(file); } // outro disco
  return { name: path.basename(dest), path: dest, bytes: fs.statSync(dest).size };
}
const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);

function ffmpegRun(job, args, outDur) {
  return run(BINS.ffmpeg, ['-hide_banner', '-nostdin', '-y', '-v', 'error', '-nostats', '-progress', 'pipe:1', ...args], {
    onLine: l => { const m = l.match(/^out_time_us=(\d+)/); if (m && outDur > 0) step(job, null, Number(m[1]) / 1e6 / outDur); },
    onSpawn: c => (job.child = c),
    timeout: 3600000,
  });
}

// ---------- exportar trecho ----------
const LABEL = { mp4: 'MP4', mp3: 'MP3', gif: 'GIF', jxl: 'JPEG XL' };

async function runExport(job) {
  const r = job.req;
  const kinds = ['mp4', 'mp3', 'gif', 'jxl'].filter(k => r.formats && r.formats[k]);
  job.parts = Math.max(1, kinds.length);
  try {
    if (!kinds.length) throw new Error('Escolha pelo menos um formato.');
    const isYt = r.source.kind === 'yt';
    let src, base, filePath = null;
    if (isYt) {
      const id = yt.extractId(r.source.id);
      if (!id) throw new Error('Vídeo do YouTube inválido.');
      src = { id, duration: num(r.source.duration, 0), fps: num(r.source.fps, 30), isImage: false, hasVideo: true, hasAudio: true, alpha: false,
        height: r.source.height ? Number(r.source.height) : null };
      base = safeName(r.source.title || id);
    } else {
      const m = uploads.get(r.source.mid);
      if (!m) throw new Error('O arquivo não está mais no servidor. Abra de novo.');
      src = m.info; filePath = m.path; base = safeName(path.parse(m.name).name);
    }

    const whole = src.isImage || !!r.whole;
    const start = whole ? 0 : Math.max(0, num(r.start, 0));
    const end = whole ? src.duration : Math.min(src.duration || Infinity, num(r.end, 0));
    const dur = Math.round((end - start) * 1000) / 1000;
    if (!whole && !(dur > 0)) throw new Error('O fim precisa vir depois do início.');
    const tag = whole ? '' : ' [' + stamp(start) + '-' + stamp(end) + ']';
    const look = r.look || {};
    const speed = enc.clamp(look.speed, 1, 0.25, 4);

    if (src.isImage && (r.formats.mp4 || r.formats.mp3)) throw new Error('Imagem só sai em GIF ou JPEG XL.');
    if (!src.hasAudio && r.formats.mp3) throw new Error('Esse arquivo não tem áudio para virar MP3.');
    if (!src.hasVideo && (r.formats.mp4 || r.formats.gif || r.formats.jxl)) throw new Error('Esse arquivo só tem áudio: dá para tirar MP3.');
    if (r.formats.jxl && !TOOLS.jxl) throw new Error('Este ffmpeg não tem o encoder JPEG XL (libjxl).');

    let ytFull = null;
    const urlCache = {};
    const ytUrls = async fmt => (urlCache[fmt] = urlCache[fmt] || await yt.directUrls(src.id, fmt));
    const seg = at => (at != null ? ['-ss', String(at)] : whole ? [] : ['-ss', String(start), '-t', String(dur)]);

    async function inputFor(kind, at) {
      if (!isYt) return { args: [...seg(at), '-i', filePath], v: '0:v:0', a: src.hasAudio ? '0:a:0' : null };
      if (ytFull) return { args: [...seg(at), '-i', ytFull], v: '0:v:0', a: '0:a:0' };
      if (kind === 'mp3') {
        const [u] = await ytUrls('bestaudio/best');
        return { args: [...seg(at), '-i', u], v: null, a: '0:a:0' };
      }
      const urls = await ytUrls(yt.formatSelector(src.height));
      if (urls.length >= 2 && kind === 'mp4') return { args: [...seg(at), '-i', urls[0], ...seg(at), '-i', urls[1]], v: '0:v:0', a: '1:a:0' };
      return { args: [...seg(at), '-i', urls[0]], v: '0:v:0', a: '0:a:0' };
    }
    const fetchFull = async () => {
      step(job, 'Baixando o vídeo inteiro do YouTube', 0);
      ytFull = await yt.ensureFullStream(src.id, src.height, hooks(job));
    };

    for (const kind of kinds) {
      if (job.cancelled) break;
      const fmt = r.formats[kind];
      const animated = kind === 'jxl' && fmt.mode !== 'static' && !src.isImage;
      const frameAt = kind === 'jxl' && !animated && !src.isImage ? Math.max(0, num(fmt.frameAt, start)) : null;
      const out = uniquePath(base + (frameAt != null ? ' [quadro ' + stamp(frameAt) + ']' : tag), kind, targetDir(job));
      const outDur = kind === 'gif' || animated ? dur / speed : frameAt != null ? 0 : dur;
      const label = 'Gerando ' + LABEL[kind] + (animated ? ' animado' : '');
      step(job, label, 0);

      const plain = !r.crop && !Number(look.sharpen) && !Number(look.brightness)
        && (!look.saturation || look.saturation == 1) && (!look.contrast || look.contrast == 1);
      if (isYt && whole && !ytFull && (kind === 'mp3' || (kind === 'mp4' && plain && !Number(fmt.height)))) {
        step(job, kind === 'mp3' ? 'Baixando o áudio' : 'Baixando o vídeo', 0);
        await yt.downloadWhole(src.id, kind, src.height, out, hooks(job));
      } else {
        if (isYt && whole && !ytFull) { await fetchFull(); step(job, label, 0); }
        const build = input => kind === 'gif' ? enc.gif(input, r, out, src)
          : kind === 'jxl' ? enc.jxl(input, r, out, src, animated)
          : enc[kind](input, r, out);
        try {
          await ffmpegRun(job, build(await inputFor(kind, frameAt)), outDur);
        } catch (e) {
          if (e.cancelled || !isYt || ytFull) throw e;
          job.note = 'O corte direto do YouTube falhou, então o vídeo inteiro foi baixado e cortado aqui.';
          try { fs.unlinkSync(out); } catch (_) {}
          await fetchFull(); step(job, label, 0);
          await ffmpegRun(job, build(await inputFor(kind, frameAt)), outDur);
        }
      }
      if (!fs.existsSync(out)) throw new Error(LABEL[kind] + ': terminou sem erro mas o arquivo não apareceu.');
      job.results.push({ kind, name: path.basename(out), path: out, bytes: fs.statSync(out).size, draft: !!r.draft });
      job.part++; step(job, null, 0);
    }
    finish(job);
  } catch (e) { finish(job, e); }
}

// ---------- imagens → JPEG XL ----------
async function runImages(job) {
  const r = job.req;
  const mids = (r.mids || []).filter(m => uploads.has(m));
  job.parts = Math.max(1, mids.length);
  try {
    if (!mids.length) throw new Error('Nenhum arquivo para converter.');
    if (!TOOLS.jxl && !TOOLS.cjxl) throw new Error('Nem o ffmpeg com libjxl nem o cjxl estão disponíveis.');
    for (const mid of mids) {
      if (job.cancelled) break;
      const m = uploads.get(mid);
      step(job, 'Convertendo ' + m.name, 0);
      const out = uniquePath(safeName(path.parse(m.name).name), 'jxl', targetDir(job));
      const plan = enc.imageToJxl(m.path, m.info, r, out, TOOLS.cjxl);
      const item = { mid, kind: 'jxl', name: path.basename(out), path: out, source: m.name, inBytes: m.size, mode: plan.mode, draft: !!r.draft };
      try {
        if (plan.tool === 'cjxl') await run(BINS.cjxl, plan.args, { onSpawn: c => (job.child = c), timeout: 600000 });
        else await ffmpegRun(job, plan.args, m.info.isImage ? 0 : m.info.duration);
        item.bytes = fs.statSync(out).size;
      } catch (e) {
        if (e.cancelled || job.cancelled) throw e;
        item.error = e.message.split('\n').pop();
        try { fs.unlinkSync(out); } catch (_) {}
      }
      job.results.push(item);
      job.part++; step(job, null, 0);
    }
    finish(job);
  } catch (e) { finish(job, e); }
}

function start(kind, req) {
  const job = newJob(req);
  (kind === 'images' ? runImages : runExport)(job);
  return job.id;
}

module.exports = { jobs, start, cancel, view, saveDraft };
