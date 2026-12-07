import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { Crop, Maximize2, Pause, Play, Repeat, Volume2, VolumeX, ZoomIn } from 'lucide-react';
import { Timeline, fmt } from '../lib/timeline.js';
import { createCrop } from '../lib/crop.js';
import { ytPlayer, filePlayer } from '../lib/player.js';
import { parseTime } from '../lib/format.js';
import { Segmented } from './ui.jsx';

const ASPECTS = [
  { value: 0, label: 'Livre' }, { value: 1, label: '1:1' }, { value: 16 / 9, label: '16:9' },
  { value: 9 / 16, label: '9:16' }, { value: 4 / 5, label: '4:5' },
];

/**
 * Palco (player + recorte), transporte e timeline.
 * Avisa o pai em onChange({ inPt, outPt, whole, crop }); o pai lê o tempo atual com ref.now().
 */
const Editor = forwardRef(function Editor({ source, allowCrop, active, onChange }, ref) {
  const stageRef = useRef(null), hostRef = useRef(null), layerRef = useRef(null), tlRef = useRef(null), tcRef = useRef(null);
  const player = useRef(null), tl = useRef(null), crop = useRef(null);
  const live = useRef({ whole: false, loop: false, muted: true, aspect: 0, source: null, active });

  const [marks, setMarks] = useState({ inPt: 0, outPt: 0 });
  const [whole, setWholeState] = useState(false);
  const [loop, setLoop] = useState(false);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [cropOn, setCropOn] = useState(false);
  const [aspect, setAspect] = useState(0);
  const [cropRev, setCropRev] = useState(0);
  const [noPreview, setNoPreview] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  live.current = { ...live.current, whole, loop, muted, aspect, source, active };

  // timeline e recorte nascem uma vez
  useEffect(() => {
    tl.current = new Timeline(tlRef.current, {
      onSeek: t => player.current && player.current.seek(t),
      onScrub: t => player.current && player.current.seek(t),
      onChange: (a, b) => setMarks({ inPt: a, outPt: b }),
    });
    crop.current = createCrop(layerRef.current, {
      ratio: () => {
        const { aspect: r, source: s } = live.current;
        return r && s && s.width ? r * (s.height / s.width) : 0;
      },
      onChange: () => setCropRev(n => n + 1),
    });
    const obs = new MutationObserver(() => setZoomed(tlRef.current.classList.contains('is-zoomed')));
    obs.observe(tlRef.current, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  const setWhole = useCallback(w => { setWholeState(w); tl.current.setWhole(w); }, []);

  // troca de fonte: novo player, timeline zerada, recorte limpo
  useEffect(() => {
    if (!source) return;
    let dead = false;
    setNoPreview(false); setCropOn(false); crop.current.rect = null; setCropRev(n => n + 1);
    crop.current.setSource(source.width, source.height);
    (async () => {
      const p = source.kind === 'yt'
        ? await ytPlayer(hostRef.current, source.id)
        : filePlayer(hostRef.current, source.url, source.previewAsImage, () => setNoPreview(true));
      if (dead) { p.destroy(); return; }
      p.mute(live.current.muted);
      player.current = p;
    })();
    if (!source.isImage) {
      const d = source.duration;
      tl.current.load({
        duration: d, fps: source.fps, aspect: source.width / source.height || 16 / 9,
        thumb: source.kind === 'file' && source.hasVideo ? t => `/api/thumb?m=${source.mid}&t=${t}` : null,
        inPt: 0, outPt: Math.min(d, 10),
      });
      setMarks({ inPt: 0, outPt: Math.min(d, 10) });
      setWhole(d <= 10);
    }
    return () => { dead = true; if (player.current) { try { player.current.destroy(); } catch (_) {} } player.current = null; };
  }, [source, setWhole]);

  // pausa ao sair da seção
  useEffect(() => { if (!active && player.current) player.current.pause(); }, [active]);

  // relógio: cursor da timeline, tempo na tela e loop do trecho
  useEffect(() => {
    let raf, wasPlaying = false;
    const tick = () => {
      const p = player.current, s = live.current.source;
      if (p && s && !s.isImage && live.current.active) {
        const t = p.now();
        const T = tl.current;
        if (live.current.loop && !live.current.whole && !p.paused() && (t >= T.out || t < T.in - 0.25)) p.seek(T.in);
        T.setTime(t);
        if (tcRef.current) tcRef.current.textContent = fmt(t);
        const isPlaying = !p.paused();
        if (isPlaying !== wasPlaying) { wasPlaying = isPlaying; setPlaying(isPlaying); }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // a camada de recorte cobre exatamente a imagem (sem as tarjas)
  useLayoutEffect(() => {
    const place = () => {
      const st = stageRef.current, L = layerRef.current, s = live.current.source;
      if (!s || !s.width) return;
      const W = st.clientWidth, H = st.clientHeight, r = s.width / s.height;
      let w = W, h = W / r;
      if (h > H) { h = H; w = H * r; }
      Object.assign(L.style, { left: (W - w) / 2 + 'px', top: (H - h) / 2 + 'px', width: w + 'px', height: h + 'px' });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, [source]);

  // avisa o pai
  useEffect(() => {
    onChange && onChange({ inPt: marks.inPt, outPt: marks.outPt, whole, crop: crop.current && crop.current.rect });
  }, [marks, whole, cropRev, onChange]);

  useImperativeHandle(ref, () => ({ now: () => (player.current ? player.current.now() : 0) }), []);

  const togglePlay = useCallback(() => {
    const p = player.current; if (!p) return;
    if (p.paused()) {
      const t = p.now(), T = tl.current;
      if (live.current.loop && !live.current.whole && (t < T.in || t >= T.out - 0.05)) p.seek(T.in);
      p.play();
    } else p.pause();
  }, []);

  const markHere = useCallback(which => {
    const p = player.current, T = tl.current; if (!p) return;
    if (live.current.whole) setWhole(false);
    const t = p.now();
    if (which === 'in') { if (t >= T.out) T.setRange(t, Math.min(T.dur, t + 3)); else T.setIn(t); }
    else { if (t <= T.in) T.setRange(Math.max(0, t - 3), t); else T.setOut(t); }
  }, [setWhole]);

  // atalhos de teclado (só na seção visível)
  useEffect(() => {
    if (!active) return;
    const onKey = e => {
      const s = live.current.source, p = player.current;
      if (!s || s.isImage || !p) return;
      const a = document.activeElement;
      if (a && /INPUT|SELECT|TEXTAREA/.test(a.tagName) && a.type !== 'range') return;
      const k = e.key.toLowerCase(), T = tl.current;
      const frame = s.kind === 'yt' ? 0.1 : 1 / (s.fps || 30);
      if (k === ' ') { e.preventDefault(); togglePlay(); }
      else if (k === 'i') markHere('in');
      else if (k === 'o') markHere('out');
      else if (k === 'l') toggleLoop();
      else if (k === '[') p.seek(T.in);
      else if (k === ']') p.seek(T.out);
      else if (k === 'arrowleft' || k === 'arrowright') {
        e.preventDefault(); p.pause();
        p.seek(Math.max(0, Math.min(T.dur, p.now() + (e.shiftKey ? 1 : frame) * (k === 'arrowleft' ? -1 : 1))));
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  // tempo digitado: se o início passar do fim (ou o fim ficar antes do início), o trecho anda junto
  const commitTime = (which, t) => {
    const T = tl.current, len = T.out - T.in;
    if (live.current.whole) setWhole(false);
    if (which === 'in') { if (t >= T.out) T.setRange(t, Math.min(T.dur, t + len)); else T.setIn(t); }
    else { if (t <= T.in) T.setRange(Math.max(0, t - len), t); else T.setOut(t); }
    if (player.current) player.current.seek(which === 'in' ? T.in : T.out);
  };

  const toggleLoop = () => {
    const next = !live.current.loop; setLoop(next);
    if (next && player.current) { player.current.seek(tl.current.in); player.current.play(); }
  };
  const toggleMute = () => { const m = !muted; setMuted(m); player.current && player.current.mute(m); };
  const toggleCrop = () => {
    const on = !cropOn; setCropOn(on);
    if (on && !crop.current.rect) crop.current.fit();
    if (on && player.current) player.current.pause();
  };
  const pickAspect = r => { setAspect(r); live.current.aspect = r; setCropOn(true); crop.current.fit(); };

  const isImg = source && source.isImage;
  const hasCrop = !!(crop.current && crop.current.rect);
  const showCrop = allowCrop && source && source.hasVideo;

  return (
    <div className="editor">
      {showCrop && (
        <div className="frame-tools">
          <button type="button" className={`tool ${cropOn ? 'is-on' : ''}`} aria-pressed={cropOn} onClick={toggleCrop}>
            <Crop size={15} aria-hidden />Recortar área
          </button>
          <Segmented size="sm" value={aspect} onChange={pickAspect} options={ASPECTS} label="Proporção do recorte" />
          {hasCrop && <button type="button" className="link" onClick={() => { crop.current.clear(); setCropOn(false); }}>Usar o quadro inteiro</button>}
        </div>
      )}

      <div className="stage" ref={stageRef} style={{ aspectRatio: source && source.width ? Math.max(source.width / source.height, 4 / 3) : '16 / 9' }}>
        <div className="screen" ref={hostRef} />
        <div className={`crop-layer ${cropOn ? 'on' : ''}`} ref={layerRef} />
        {noPreview && <p className="stage-msg">O navegador não mostra esse formato. Dá para exportar igual, mas sem prévia.</p>}
      </div>

      <div className={`transport ${isImg ? 'is-hidden' : ''} ${whole ? 'is-whole' : ''}`}>
        <button type="button" className="play" onClick={togglePlay} aria-label={playing ? 'Pausar' : 'Tocar'}>
          {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
        </button>
        <div className="tc"><span ref={tcRef} className="num">0:00.00</span><small className="num">de {fmt(source ? source.duration : 0, 0)}</small></div>

        <Segmented value={whole ? 'whole' : 'part'} onChange={v => setWhole(v === 'whole')} label="O que usar"
          options={[{ value: 'part', label: 'Trecho' }, { value: 'whole', label: 'Vídeo inteiro' }]} />

        <div className="marks">
          <TimeField label="Início" value={marks.inPt} onCommit={t => commitTime('in', t)} onMark={() => markHere('in')} mark="[" />
          <TimeField label="Fim" value={marks.outPt} onCommit={t => commitTime('out', t)} onMark={() => markHere('out')} mark="]" />
          <div className="mark mark-len"><span>Duração</span><b className="num">{fmt(marks.outPt - marks.inPt)}</b></div>
        </div>

        <div className="transport-right">
          <button type="button" className={`icon-btn ${loop ? 'is-on' : ''}`} onClick={toggleLoop} aria-pressed={loop} title="Repetir o trecho (L)"><Repeat size={17} /></button>
          <button type="button" className="icon-btn" onClick={toggleMute} title={muted ? 'Ligar o som' : 'Tirar o som'}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
        </div>
      </div>

      <div className={`timeline ${isImg ? 'is-hidden' : ''}`} ref={tlRef} />
      <div className={`tl-foot ${isImg ? 'is-hidden' : ''}`}>
        <span>Arraste as pontas para ajustar o trecho. Com Alt, arrastar cria outro; a roda do mouse aproxima.</span>
        <span className="tl-zoom">
          <button type="button" className="link" onClick={() => tl.current.zoomToSelection()}><ZoomIn size={14} aria-hidden />Zoom no trecho</button>
          {zoomed && <button type="button" className="link" onClick={() => tl.current.zoomAll()}><Maximize2 size={14} aria-hidden />Ver tudo</button>}
        </span>
      </div>
    </div>
  );
});

function TimeField({ label, value, onCommit, onMark, mark }) {
  const [text, setText] = useState(null); // null = mostrando o valor real
  // lê o valor do próprio campo: o estado pode ainda não ter atualizado quando o foco sai
  const commit = raw => { const t = parseTime(raw); if (!isNaN(t)) onCommit(t); setText(null); };
  return (
    <label className="mark">
      <span>{label}</span>
      <input className="num" value={text ?? fmt(value)} spellCheck={false}
        onFocus={() => setText(fmt(value))} onChange={e => setText(e.target.value)} onBlur={e => commit(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') { setText(null); e.target.blur(); } }} />
      <button type="button" className="mark-set" onClick={e => { e.preventDefault(); onMark(); }} title={`Marcar aqui (${mark === '[' ? 'I' : 'O'})`}>{mark}</button>
    </label>
  );
}

export default Editor;
