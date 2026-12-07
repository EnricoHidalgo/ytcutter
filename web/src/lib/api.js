// Conversa com o servidor local.
export async function api(path, body) {
  const init = body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  const r = await fetch(path, init);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'O servidor respondeu ' + r.status + '.');
  return j;
}

// envia um arquivo com progresso; o servidor devolve o que o ffprobe leu
export function upload(file, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', '/api/upload');
    x.setRequestHeader('X-Name', encodeURIComponent(file.name));
    x.upload.onprogress = e => e.lengthComputable && onProgress && onProgress(e.loaded / e.total);
    x.onload = () => {
      let r = {};
      try { r = JSON.parse(x.responseText); } catch (_) {}
      x.status === 200 ? resolve(r) : reject(new Error(r.error || 'Não deu para ler o arquivo.'));
    };
    x.onerror = () => reject(new Error('O servidor não respondeu. O YTCutter está aberto?'));
    x.send(file);
  });
}

export const fileUrl = (p, download) => '/api/file?p=' + encodeURIComponent(p) + (download ? '&dl=1' : '');
export const thumbUrl = (mid, t = 0, h = 88) => `/api/thumb?m=${mid}&t=${t}&h=${h}`;
export const reveal = path => api('/api/reveal', { path });
export const openOutDir = () => api('/api/reveal', { dir: true });

// ---------- ponte com a janela do YTCutter.exe (WebView2) ----------
const host = typeof window !== 'undefined' && window.chrome && window.chrome.webview;
const pending = new Map();
let msgId = 0;
if (host) host.addEventListener('message', e => {
  const d = e.data || {};
  const done = pending.get(d.id);
  if (done) { pending.delete(d.id); done(d); }
});

// seletor de pasta nativo: pela janela do app, ou pelo servidor quando aberto num navegador
export async function pickFolder(current) {
  if (host) return new Promise(resolve => {
    const id = ++msgId;
    pending.set(id, d => resolve(d.path || null));
    host.postMessage({ id, type: 'pickFolder', current });
  });
  return (await api('/api/pick-folder', {})).path;
}
export const setOutDir = outDir => api('/api/config', { outDir });
export const saveDraft = path => api('/api/save', { path });
export const openFile = path => api('/api/open', { path });
