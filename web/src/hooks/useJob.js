import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';

// Dispara um trabalho no servidor e acompanha o progresso até terminar.
export function useJob() {
  const { addRecent } = useApp();
  const [job, setJob] = useState(null);
  const timer = useRef(null);
  const seen = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  const poll = useCallback(async id => {
    let j;
    try { j = await api('/api/job?id=' + id); } catch (_) { timer.current = setTimeout(() => poll(id), 800); return; }
    // rascunhos só entram nos recentes quando forem salvos
    const fresh = j.results.slice(seen.current).filter(r => !r.error && !r.draft);
    seen.current = j.results.length;
    if (fresh.length) addRecent(fresh);
    setJob({ id, ...j });
    if (j.state === 'running') timer.current = setTimeout(() => poll(id), 350);
  }, [addRecent]);

  const start = useCallback(async (path, body) => {
    clearTimeout(timer.current);
    seen.current = 0;
    setJob({ state: 'starting', pct: 0, step: 'Começando', results: [] });
    try {
      const { jobId } = await api(path, body);
      poll(jobId);
    } catch (e) {
      setJob({ state: 'error', error: e.message, results: [] });
    }
  }, [poll]);

  // depois de salvar um rascunho, o resultado passa a apontar para o arquivo definitivo
  const replaceResult = useCallback((oldPath, saved) => {
    setJob(j => j && { ...j, results: j.results.map(r => (r.path === oldPath ? { ...r, ...saved, draft: false } : r)) });
    addRecent([saved]);
  }, [addRecent]);

  const cancel = useCallback(() => { if (job && job.id) api('/api/cancel', { id: job.id }).catch(() => {}); }, [job]);
  const running = !!job && (job.state === 'running' || job.state === 'starting');
  return { job, start, cancel, running, replaceResult, clear: () => setJob(null) };
}
