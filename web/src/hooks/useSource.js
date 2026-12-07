import { useCallback, useRef, useState } from 'react';
import { api, upload } from '../lib/api.js';

// Carrega uma fonte: link do YouTube (via yt-dlp) ou arquivo do PC (enviado ao servidor).
export function useSource() {
  const [source, setSource] = useState(null);
  const [busy, setBusy] = useState(null); // { label, pct }
  const [error, setError] = useState('');
  const urlRef = useRef(null);

  const release = () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); urlRef.current = null; };

  const loadLink = useCallback(async url => {
    setError(''); setBusy({ label: 'Buscando o vídeo no YouTube' });
    try {
      const info = await api('/api/info', { url });
      release();
      setSource({ kind: 'yt', isImage: false, hasVideo: true, hasAudio: true, ...info });
    } catch (e) { setError(e.message); }
    setBusy(null);
  }, []);

  const loadFile = useCallback(async file => {
    setError(''); setBusy({ label: 'Lendo ' + file.name, pct: 0 });
    try {
      const r = await upload(file, p => setBusy({ label: 'Lendo ' + file.name, pct: p }));
      release();
      urlRef.current = URL.createObjectURL(file);
      setSource({ kind: 'file', ...r, url: urlRef.current, previewAsImage: file.type.startsWith('image/'), title: file.name });
    } catch (e) { setError(e.message); }
    setBusy(null);
  }, []);

  const clear = useCallback(() => { release(); setSource(null); setError(''); }, []);
  return { source, busy, error, loadLink, loadFile, clear };
}
