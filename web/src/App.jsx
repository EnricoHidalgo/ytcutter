import { useEffect, useState } from 'react';
import Sidebar from './components/Sidebar.jsx';
import { SECTIONS } from './sections/index.js';
import { useApp } from './context/AppContext.jsx';

const KEY = 'ytc.section';

export default function App() {
  const { envError } = useApp();
  const [current, setCurrent] = useState(() => {
    const saved = localStorage.getItem(KEY);
    return SECTIONS.some(s => s.id === saved) ? saved : SECTIONS[0].id;
  });
  useEffect(() => { localStorage.setItem(KEY, current); }, [current]);

  return (
    <div className="shell" data-section={current}>
      <Sidebar current={current} onSelect={setCurrent} />
      <main className="main">
        {envError && <p className="banner">{envError}</p>}
        {/* as seções ficam montadas: trocar de aba não perde o vídeo carregado */}
        {SECTIONS.map(({ id, Component }) => (
          <div key={id} hidden={current !== id}>
            <Component active={current === id} />
          </div>
        ))}
      </main>
    </div>
  );
}
