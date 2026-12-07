'use strict';
/*
 * Monta os argumentos do ffmpeg para cada formato de saída.
 * `input` = { args: [...entradas], v: '0:v:0', a: '1:a:0' | null }
 */

const clamp = (v, def, min, max) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};

// recorte normalizado (0..1) → expressão independente da resolução
function cropFilter(c) {
  if (!c) return null;
  const x = clamp(c.x, 0, 0, 0.98), y = clamp(c.y, 0, 0, 0.98);
  const w = clamp(c.w, 1, 0.02, 1 - x), h = clamp(c.h, 1, 0.02, 1 - y);
  if (w > 0.999 && h > 0.999) return null;
  const f = n => n.toFixed(5);
  return `crop=trunc(iw*${f(w)}/2)*2:trunc(ih*${f(h)}/2)*2:trunc(iw*${f(x)}):trunc(ih*${f(y)})`;
}

function lookFilters(look) {
  const f = [];
  const sat = clamp(look.saturation, 1, 0, 3), con = clamp(look.contrast, 1, 0.5, 2), bri = clamp(look.brightness, 0, -0.3, 0.3);
  if (sat !== 1 || con !== 1 || bri !== 0) f.push(`eq=saturation=${sat}:contrast=${con}:brightness=${bri}`);
  const shp = clamp(look.sharpen, 0, 0, 2);
  if (shp > 0) f.push(`unsharp=5:5:${shp}`);
  return f;
}

const widthOf = v => { const n = Math.round(clamp(v, 0, 0, 8192)); return n >= 16 ? n : 0; };

// cadeia comum de GIF/JXL animado
function animChain(o, look, fps, width, isImage) {
  const f = [];
  const c = cropFilter(o.crop);
  if (c) f.push(c);
  const speed = clamp(look.speed, 1, 0.25, 4);
  if (!isImage && speed !== 1) f.push(`setpts=PTS/${speed}`);
  if (!isImage && fps) f.push(`fps=${fps}`);
  if (width) f.push(`scale=${width}:-2:flags=lanczos`);
  return f.concat(lookFilters(look));
}

function mp4(input, o, out) {
  const s = o.formats.mp4;
  const f = [];
  const c = cropFilter(o.crop);
  if (c) f.push(c);
  const h = Math.round(clamp(s.height, 0, 0, 4320));
  if (h) f.push(`scale=-2:'min(${h},ih)':flags=lanczos`);
  f.push(...lookFilters(o.look));
  const crf = Math.round(clamp(s.crf, 20, 14, 32));
  return [
    ...input.args, '-map', input.v, ...(input.a ? ['-map', input.a + '?'] : []),
    ...(f.length ? ['-vf', f.join(',')] : []),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', String(crf), '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out,
  ];
}

function mp3(input, o, out) {
  const q = { alta: ['-b:a', '320k'], media: ['-q:a', '2'], leve: ['-q:a', '5'] }[o.formats.mp3.quality] || ['-q:a', '2'];
  return [...input.args, '-map', input.a, '-vn', '-c:a', 'libmp3lame', ...q, out];
}

const DITHERS = ['sierra2_4a', 'floyd_steinberg', 'sierra2', 'sierra3', 'burkes', 'atkinson', 'bayer', 'none'];

function gif(input, o, out, src) {
  const g = o.formats.gif;
  let fps = clamp(g.fps, 0, 0, 50);
  if (!fps && src.fps > 50) fps = 50; // GIF guarda atraso em centésimos: 50 fps é o teto real
  if (fps && src.fps && fps > src.fps) fps = 0; // não inventa quadros repetidos
  const colors = Math.round(clamp(g.colors, 256, 2, 256));
  const mode = ['perframe', 'diff', 'full'].includes(g.palette) ? g.palette : 'perframe';
  const dither = DITHERS.includes(g.dither) ? g.dither : 'sierra2_4a';
  const f = animChain(o, o.look, fps, widthOf(g.width), src.isImage);
  if (g.denoise) f.unshift('hqdn3d=1.5:1.5:3:3');
  const pg = `palettegen=max_colors=${colors}:reserve_transparent=${src.alpha ? 1 : 0}:stats_mode=${mode === 'perframe' ? 'single' : mode}`;
  const pu = `paletteuse=dither=${dither}` +
    (dither === 'bayer' ? `:bayer_scale=${Math.round(clamp(g.bayerScale, 3, 0, 5))}` : '') +
    ':diff_mode=rectangle' + (mode === 'perframe' ? ':new=1' : '');
  const loop = g.loop === 'once' ? '-1' : String(Math.round(clamp(g.loop, 0, 0, 100)));
  return [
    ...input.args,
    '-filter_complex', `[${input.v}]${f.length ? f.join(',') : 'null'},split[a][b];[a]${pg}[p];[b][p]${pu}[out]`,
    '-map', '[out]', '-loop', loop, '-f', 'gif', out,
  ];
}

function jxl(input, o, out, src, animated) {
  const j = o.formats.jxl;
  let fps = animated ? clamp(j.fps, 0, 0, 120) : 0;
  if (fps && src.fps && fps > src.fps) fps = 0;
  const f = animChain(o, o.look, fps, widthOf(j.width), src.isImage || !animated);
  return [
    ...input.args, '-map', input.v, '-an',
    ...(f.length ? ['-vf', f.join(',')] : []),
    ...(animated ? [] : ['-frames:v', '1']),
    '-c:v', animated ? 'libjxl_anim' : 'libjxl',
    '-distance', String(clamp(j.distance, 1, 0, 15)), '-effort', String(Math.round(clamp(j.effort, 7, 1, 9))),
    '-pix_fmt', src.alpha ? 'rgba' : 'rgb24',
    // o muxer image2 falha com libjxl_anim; image2pipe grava o arquivo inteiro
    '-f', 'image2pipe', out,
  ];
}

module.exports = { mp4, mp3, gif, jxl, clamp };

// ---------- arquivo de imagem (ou GIF/APNG animado) → JPEG XL ----------
const CJXL_IN = /\.(png|apng|gif|jpe?g)$/i;

// cjxl quando dá (é o único que faz JPEG → JXL sem perda e reversível); senão ffmpeg
function imageToJxl(file, info, o, out, hasCjxl) {
  // GIF é imagem de paleta: sem perda fica menor que o GIF; com perda, maior
  const distance = /\.gif$/i.test(file) ? 0 : clamp(o.distance, 1, 0, 15);
  const effort = Math.round(clamp(o.effort, 7, 1, 9));
  const maxW = widthOf(o.maxWidth);
  const isJpeg = /\.jpe?g$/i.test(file);
  const resize = maxW && maxW < info.width;
  if (hasCjxl && CJXL_IN.test(file) && !resize) {
    const args = [file, out, '-e', String(effort)];
    if (isJpeg && o.losslessJpeg) args.push('--lossless_jpeg=1');
    else args.push('-d', String(distance), ...(isJpeg ? ['--lossless_jpeg=0'] : []));
    return { tool: 'cjxl', args, mode: isJpeg && o.losslessJpeg ? 'jpeg-reversivel' : distance === 0 ? 'sem-perda' : 'com-perda' };
  }
  const animated = !info.isImage;
  return {
    tool: 'ffmpeg',
    mode: distance === 0 ? 'sem-perda' : 'com-perda',
    args: ['-i', file, ...(resize ? ['-vf', `scale=${maxW}:-2:flags=lanczos`] : []),
      ...(animated ? [] : ['-frames:v', '1']), '-c:v', animated ? 'libjxl_anim' : 'libjxl',
      '-distance', String(distance), '-effort', String(effort), '-pix_fmt', info.alpha ? 'rgba' : 'rgb24', '-f', 'image2pipe', out],
  };
}

module.exports.imageToJxl = imageToJxl;
