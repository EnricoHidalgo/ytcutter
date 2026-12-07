import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, pickFolder, setOutDir } from '../lib/api.js';

// Estado compartilhado: ferramentas, pasta de saída, tema e arquivos salvos recentemente.
const Ctx = createContext(null);
const RECENT = 'ytc.recent';
const THEME = 'ytc.theme';

export function AppProvider({ children }) {
  const [env, setEnv] = useState(null);
  const [envError, setEnvError] = useState('');
  const [outDir, setOut] = useState('');
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME) || 'system');
  const [recent, setRecent] = useState(() => {
    try { return JSON.parse(localStorage.getItem(RECENT)) || []; } catch (_) { return []; }
  });

  useEffect(() => {
    api('/api/env').then(e => { setEnv(e); setOut(e.outDir); })
      .catch(() => setEnvError('O servidor não respondeu. Abra pelo atalho do YTCutter.'));
  }, []);

  // tema: claro, escuro ou o do Windows
  useEffect(() => {
    localStorage.setItem(THEME, theme);
    const mq = matchMedia('(prefers-color-scheme: light)');
    const apply = () => {
      const t = theme === 'system' ? (mq.matches ? 'light' : 'dark') : theme;
      document.documentElement.dataset.theme = t;
      // na janela do YTCutter.exe, a barra de título acompanha o tema
      const host = window.chrome && window.chrome.webview;
      if (host) host.postMessage({ type: 'theme', dark: t === 'dark' });
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);

  const addRecent = useCallback(items => {
    if (!items.length) return;
    setRecent(prev => {
      const paths = new Set(items.map(i => i.path));
      const next = [...items.map(i => ({ ...i, at: Date.now() })), ...prev.filter(p => !paths.has(p.path))].slice(0, 30);
      localStorage.setItem(RECENT, JSON.stringify(next));
      return next;
    });
  }, []);
  const clearRecent = useCallback(() => { localStorage.removeItem(RECENT); setRecent([]); }, []);

  const changeOutDir = useCallback(async () => {
    const picked = await pickFolder(outDir);
    if (!picked) return;
    const r = await setOutDir(picked);
    setOut(r.outDir);
  }, [outDir]);

  return (
    <Ctx.Provider value={{ env, envError, outDir, changeOutDir, theme, setTheme, recent, addRecent, clearRecent }}>
      {children}
    </Ctx.Provider>
  );
}

export const useApp = () => useContext(Ctx);
