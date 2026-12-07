import { FolderOpen, Monitor, Moon, Sun, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { openOutDir, reveal } from '../lib/api.js';
import { bytes } from '../lib/format.js';
import { SECTIONS } from '../sections/index.js';
import Logo from './Logo.jsx';

const KIND = { mp4: 'MP4', mp3: 'MP3', gif: 'GIF', jxl: 'JXL' };
const THEMES = [
  { value: 'system', icon: Monitor, title: 'Igual ao Windows' },
  { value: 'light', icon: Sun, title: 'Claro' },
  { value: 'dark', icon: Moon, title: 'Escuro' },
];

// mostra só o fim do caminho: "Downloads\YTCutter"
const shortPath = p => (p ? p.split(/[\\/]/).filter(Boolean).slice(-2).join('\\') : '');

export default function Sidebar({ current, onSelect }) {
  const { env, outDir, changeOutDir, theme, setTheme, recent, clearRecent } = useApp();
  const missing = env ? [!env.tools.ytdlp && 'yt-dlp', !env.tools.ffmpeg && 'ffmpeg', !env.tools.jxl && 'JPEG XL'].filter(Boolean) : [];

  return (
    <aside className="side">
      <div className="brand"><Logo /><span>YTCutter</span></div>

      <nav className="nav" aria-label="Seções">
        {SECTIONS.map(s => (
          <button key={s.id} type="button" className="nav-item" data-section={s.id} aria-current={current === s.id ? 'page' : undefined}
            onClick={() => onSelect(s.id)}>
            <s.icon className="nav-icon" size={18} aria-hidden />
            <span className="nav-text"><b>{s.title}</b><small>{s.short}</small></span>
          </button>
        ))}
      </nav>

      <div className="recent">
        <div className="recent-head">
          <h2>Salvos recentemente</h2>
          {recent.length > 0 && <button type="button" className="icon-btn icon-btn-sm" onClick={clearRecent} title="Limpar lista" aria-label="Limpar lista"><Trash2 size={14} /></button>}
        </div>
        {recent.length === 0
          ? <p className="recent-empty">Nada salvo ainda.</p>
          : <ul>{recent.slice(0, 10).map(r => (
              <li key={r.path}>
                <button type="button" onClick={() => reveal(r.path).catch(() => {})} title={'Mostrar ' + r.name + ' na pasta'}>
                  <span className={`kind kind-${r.kind}`}>{KIND[r.kind]}</span>
                  <span className="recent-name">{r.name}</span>
                  <span className="recent-size num">{bytes(r.bytes)}</span>
                </button>
              </li>))}
            </ul>}
      </div>

      <div className="side-foot">
        {missing.length > 0 && <p className="side-warn">Faltando: {missing.join(', ')}. Rode o setup.ps1.</p>}
        <div className="outdir">
          <span className="outdir-label">Pasta de saída</span>
          <button type="button" className="outdir-path" onClick={() => openOutDir().catch(() => {})} title={outDir + '\n(clique para abrir)'}>
            <FolderOpen size={15} aria-hidden /><span>{shortPath(outDir) || '…'}</span>
          </button>
          <button type="button" className="link" onClick={() => changeOutDir().catch(() => {})}>Trocar pasta</button>
        </div>
        <div className="theme" role="radiogroup" aria-label="Tema">
          {THEMES.map(t => (
            <button key={t.value} type="button" role="radio" aria-checked={theme === t.value} title={t.title} aria-label={t.title} onClick={() => setTheme(t.value)}>
              <t.icon size={15} aria-hidden />
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
