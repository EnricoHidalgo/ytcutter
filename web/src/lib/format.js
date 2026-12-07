export { fmt } from './timeline.js';

export const bytes = b => {
  if (b == null) return '';
  if (b >= 1048576) return (b / 1048576).toFixed(b >= 1e8 ? 0 : 1).replace('.', ',') + ' MB';
  return Math.max(1, Math.round(b / 1024)) + ' KB';
};

export const parseTime = s => {
  s = String(s).trim().replace(',', '.');
  if (!s) return NaN;
  const parts = s.split(':').map(Number);
  return parts.some(isNaN) ? NaN : parts.reduce((acc, v) => acc * 60 + v, 0);
};

// tamanho de saída de um recorte normalizado, em pixels pares (como o servidor corta)
export function outSize(src, crop, width) {
  if (!src || !src.width) return '';
  const cw = Math.floor(((crop ? crop.w : 1) * src.width) / 2) * 2;
  const ch = Math.floor(((crop ? crop.h : 1) * src.height) / 2) * 2;
  const w = +width || cw;
  return `${w}×${Math.round((ch * w) / cw / 2) * 2}`;
}

export const cropWidth = (src, crop) => (src && src.width ? Math.floor(((crop ? crop.w : 1) * src.width) / 2) * 2 : 1920);
