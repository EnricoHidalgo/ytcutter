import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Sparkles, X } from 'lucide-react';
import SectionHeader from '../components/SectionHeader.jsx';
import LinkBar from '../components/LinkBar.jsx';
import DropZone from '../components/DropZone.jsx';
import Editor from '../components/Editor.jsx';
import JobStatus from '../components/JobStatus.jsx';
import ResultCard from '../components/ResultCard.jsx';
import { Button, Field, Group, Progress, Segmented, Select, Slider, Switch } from '../components/ui.jsx';
import { useSource } from '../hooks/useSource.js';
import { useJob } from '../hooks/useJob.js';
import { useApp } from '../context/AppContext.jsx';
import { cropWidth, fmt, outSize } from '../lib/format.js';

const DEFAULTS = {
  out: 'gif',
  gFps: '25', gWidth: '480', gPalette: 'perframe', gColors: 256, gDither: 'sierra2_4a', gBayer: 3, gLoop: '0', gDenoise: false,
  jMode: 'anim', jFps: '0', jWidth: '0', jDistance: 1, jEffort: 7,
  saturation: 1, contrast: 1, brightness: 0, sharpen: 0, speed: '1',
};
const PRESETS = {
  max: { gFps: '50', gWidth: '640', gPalette: 'perframe', gColors: 256, gDither: 'sierra2_4a', gDenoise: false, saturation: 1.12, contrast: 1.04, sharpen: 0.3 },
  bal: { gFps: '25', gWidth: '480', gPalette: 'diff', gColors: 256, gDither: 'sierra2_4a', gDenoise: true, saturation: 1.08, contrast: 1.02, sharpen: 0.2 },
  light: { gFps: '15', gWidth: '360', gPalette: 'full', gColors: 128, gDither: 'bayer', gDenoise: true, saturation: 1.05, contrast: 1, sharpen: 0 },
};
const KEY = 'ytc.animate';

const FPS_GIF = [['50', '50 (máximo do GIF)'], ['33.333', '33'], ['25', '25'], ['20', '20'], ['15', '15'], ['10', '10'], ['0', 'igual ao vídeo']];
const FPS_JXL = [['0', 'igual ao vídeo'], ['60', '60'], ['50', '50'], ['30', '30'], ['25', '25'], ['24', '24'], ['15', '15']];
const PALETTES = [['perframe', 'Uma por quadro (mais cor)'], ['diff', 'Única, foco no movimento'], ['full', 'Única (arquivo menor)']];
const DITHERS = [['sierra2_4a', 'Suave (sierra lite)'], ['floyd_steinberg', 'Floyd-Steinberg'], ['sierra3', 'Sierra 3'], ['atkinson', 'Atkinson (mais contraste)'],
  ['bayer', 'Grade fixa (bayer)'], ['none', 'Nenhum']];
const SPEEDS = ['0.25', '0.5', '0.75', '1', '1.25', '1.5', '2', '3'];
const opts = list => list.map(([value, label]) => ({ value, label }));

export default function Animate({ active }) {
  const { env } = useApp();
  const src = useSource();
  const job = useJob();
  const editor = useRef(null);
  const [o, setO] = useState(() => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) }; } catch (_) { return DEFAULTS; } });
  const [sel, setSel] = useState({ inPt: 0, outPt: 0, whole: true, crop: null });
  const onChange = useCallback(v => setSel(v), []);
  const set = patch => setO(prev => ({ ...prev, ...patch }));
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(o)); }, [o]);

  const s = src.source;
  const wantGif = o.out !== 'jxl', wantJxl = o.out !== 'gif';
  const jxlOk = !env || env.tools.jxl;

  // larguras possíveis, sempre abaixo da largura recortada
  const widths = useMemo(() => {
    const cw = cropWidth(s, sel.crop);
    return [{ value: '0', label: `Original (${cw}px)` }, ...[1280, 1080, 960, 800, 720, 640, 540, 480, 400, 360, 320, 240]
      .filter(w => w < cw).map(w => ({ value: String(w), label: w + 'px' }))];
  }, [s, sel.crop]);
  const pickW = v => (widths.some(w => w.value === v) ? v : '0');

  const len = !s || s.isImage ? 0 : (sel.whole ? s.duration : sel.outPt - sel.inPt) / +o.speed;
  const gifFps = s ? Math.min(+o.gFps || 50, s.fps || 30, 50) : 0;
  const jxlFps = s ? Math.min(+o.jFps || 999, s.fps || 30) : 0;
  const jxlStatic = s && (s.isImage || o.jMode === 'static');

  const go = () => {
    const now = editor.current ? editor.current.now() : 0;
    job.start('/api/export', {
      source: s.kind === 'yt'
        ? { kind: 'yt', id: s.id, title: s.title, duration: s.duration, fps: s.fps, height: Math.min(1080, (s.heights || [1080])[0] || 1080) }
        : { kind: 'file', mid: s.mid },
      whole: sel.whole, start: sel.inPt, end: sel.outPt, crop: sel.crop, draft: true,
      look: { saturation: o.saturation, contrast: o.contrast, brightness: o.brightness, sharpen: o.sharpen, speed: +o.speed },
      formats: {
        gif: wantGif && { fps: +o.gFps, width: +pickW(o.gWidth), palette: o.gPalette, colors: o.gColors, dither: o.gDither, bayerScale: o.gBayer, loop: o.gLoop, denoise: o.gDenoise },
        jxl: wantJxl && jxlOk && { mode: o.jMode, fps: +o.jFps, width: +pickW(o.jWidth), distance: o.jDistance, effort: o.jEffort, frameAt: now },
      },
    });
  };

  return (
    <div className="section" data-section="animate">
      <SectionHeader title="Vídeo para GIF ou JPEG XL"
        actions={s && <Button icon={X} onClick={() => { src.clear(); job.clear(); }}>Outro vídeo</Button>}>
        Escolha o trecho, enquadre e gere. Você vê o resultado antes e só salva o que gostar.
      </SectionHeader>

      {!s && (
        <div className="start start-split">
          <DropZone title="Solte um vídeo aqui ou clique para escolher" hint="MP4, MOV, MKV, WebM, GIF animado ou uma imagem"
            accept="video/*,image/*,.mkv,.mov,.webm" onFiles={f => src.loadFile(f[0])} />
          <div className="start-or"><span>ou</span></div>
          <LinkBar onSubmit={src.loadLink} busy={!!src.busy} disabled={env && !env.tools.ytdlp} />
          {src.busy && <div className="loading"><span>{src.busy.label}</span>{src.busy.pct != null && <Progress value={src.busy.pct * 100} />}</div>}
          {src.error && <p className="msg msg-err">{src.error}</p>}
        </div>
      )}

      {s && (
        <div className="work">
          <div className="work-main">
            <div className="media-title"><b>{s.title}</b>
              {s.isImage ? <span className="num">{s.width}×{s.height}</span>
                : <><span className="num">{fmt(s.duration, 0)}</span><span className="num">{s.width}×{s.height}</span><span className="num">{Math.round(s.fps)} fps</span></>}
            </div>
            <Editor ref={editor} source={s} allowCrop active={active} onChange={onChange} />
          </div>

          <aside className="panel">
            <Group title="Formato">
              <Segmented wide value={o.out} onChange={v => set({ out: v })} label="Formato de saída" options={[
                { value: 'gif', label: 'GIF' }, { value: 'jxl', label: 'JPEG XL', disabled: !jxlOk }, { value: 'both', label: 'Os dois', disabled: !jxlOk },
              ]} />
            </Group>

            {wantGif && (
              <Group title="GIF" aside={
                <div className="chips">{[['max', 'Máxima'], ['bal', 'Equilibrada'], ['light', 'Leve']].map(([k, l]) =>
                  <button key={k} type="button" className="chip" onClick={() => set(PRESETS[k])}>{l}</button>)}</div>}>
                {!s.isImage && <Field label="Quadros por segundo">{id => <Select id={id} value={o.gFps} onChange={v => set({ gFps: v })} options={opts(FPS_GIF)} />}</Field>}
                <Field label="Largura">{id => <Select id={id} value={pickW(o.gWidth)} onChange={v => set({ gWidth: v })} options={widths} />}</Field>
                <Field label="Paleta de cores">{id => <Select id={id} value={o.gPalette} onChange={v => set({ gPalette: v })} options={opts(PALETTES)} />}</Field>
                <Field label="Cores por paleta"><Slider min={32} max={256} step={8} value={o.gColors} onChange={v => set({ gColors: v })} /></Field>
                <Field label="Pontilhado">{id => <Select id={id} value={o.gDither} onChange={v => set({ gDither: v })} options={opts(DITHERS)} />}</Field>
                {o.gDither === 'bayer' && <Field label="Escala da grade"><Slider min={0} max={5} step={1} value={o.gBayer} onChange={v => set({ gBayer: v })} /></Field>}
                {!s.isImage && <Field label="Repetição">{id => <Select id={id} value={o.gLoop} onChange={v => set({ gLoop: v })}
                  options={opts([['0', 'Sem parar'], ['once', 'Toca uma vez'], ['1', 'Repete 1 vez'], ['2', 'Repete 2 vezes']])} />}</Field>}
                <Switch checked={o.gDenoise} onChange={v => set({ gDenoise: v })} label="Tirar granulado" hint="Menos chuvisco de cor e arquivo menor" />
              </Group>
            )}

            {wantJxl && jxlOk && (
              <Group title="JPEG XL">
                {!s.isImage && <Segmented wide value={o.jMode} onChange={v => set({ jMode: v })} label="Tipo de JPEG XL" options={[
                  { value: 'anim', label: 'Animado' }, { value: 'static', label: 'Só o quadro atual' },
                ]} />}
                {!jxlStatic && <Field label="Quadros por segundo">{id => <Select id={id} value={o.jFps} onChange={v => set({ jFps: v })} options={opts(FPS_JXL)} />}</Field>}
                <Field label="Largura">{id => <Select id={id} value={pickW(o.jWidth)} onChange={v => set({ jWidth: v })} options={widths} />}</Field>
                <Field label="Perda visual" hint="0 é sem perda; 1 já fica igual a olho nu.">
                  <Slider min={0} max={4} step={0.1} value={o.jDistance} onChange={v => set({ jDistance: v })} format={v => (v === 0 ? 'sem perda' : v.toFixed(1))} />
                </Field>
                <Field label="Esforço" hint="Mais esforço, arquivo menor e mais demora.">
                  <Slider min={1} max={9} step={1} value={o.jEffort} onChange={v => set({ jEffort: v })} />
                </Field>
              </Group>
            )}

            <Group title="Cor e movimento" aside={<button type="button" className="icon-btn" title="Voltar ao original"
              onClick={() => set({ saturation: 1, contrast: 1, brightness: 0, sharpen: 0, speed: '1' })}><RotateCcw size={15} /></button>}>
              <Field label="Saturação"><Slider min={0} max={2} step={0.05} value={o.saturation} onChange={v => set({ saturation: v })} format={v => v.toFixed(2)} /></Field>
              <Field label="Contraste"><Slider min={0.6} max={1.6} step={0.02} value={o.contrast} onChange={v => set({ contrast: v })} format={v => v.toFixed(2)} /></Field>
              <Field label="Brilho"><Slider min={-0.2} max={0.2} step={0.01} value={o.brightness} onChange={v => set({ brightness: v })} format={v => (v > 0 ? '+' : '') + v.toFixed(2)} /></Field>
              <Field label="Nitidez"><Slider min={0} max={1.5} step={0.1} value={o.sharpen} onChange={v => set({ sharpen: v })} format={v => v.toFixed(1)} /></Field>
              {!s.isImage && <Field label="Velocidade">{id => <Select id={id} value={o.speed} onChange={v => set({ speed: v })} options={SPEEDS.map(v => ({ value: v, label: v + '×' }))} />}</Field>}
            </Group>

            <div className="panel-go">
              <ul className="summary-list">
                {!s.isImage && <li><span>{sel.whole ? 'Vídeo inteiro' : 'Trecho'}</span><b className="num">{fmt(len)}</b></li>}
                {wantGif && <li><span>GIF</span><b className="num">{outSize(s, sel.crop, pickW(o.gWidth))}{!s.isImage && `, ${Math.round(len * gifFps)} quadros`}</b></li>}
                {wantJxl && jxlOk && <li><span>JPEG XL</span><b className="num">{outSize(s, sel.crop, pickW(o.jWidth))}{jxlStatic ? (s.isImage ? '' : ', 1 quadro') : `, ${Math.round(len * jxlFps)} quadros`}</b></li>}
              </ul>
              {wantGif && len > 15 && <p className="msg">GIF com mais de 15 s fica pesado. Pense em diminuir largura ou quadros.</p>}
              <Button variant="accent" size="lg" icon={Sparkles} className="btn-block" disabled={job.running} onClick={go}>
                {o.out === 'both' ? 'Gerar GIF e JPEG XL' : o.out === 'gif' ? 'Gerar GIF' : 'Gerar JPEG XL'}
              </Button>
              <JobStatus job={job.job} onCancel={job.cancel} />
            </div>
          </aside>
        </div>
      )}

      {job.job && job.job.results.length > 0 && (
        <div className="results">{job.job.results.map(r => <ResultCard key={r.path} r={r} onSaved={job.replaceResult} />)}</div>
      )}
    </div>
  );
}
