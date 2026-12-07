import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, CircleAlert, CircleCheck, ExternalLink, FolderSearch, Loader, Save, Wand2, X } from 'lucide-react';
import SectionHeader from '../components/SectionHeader.jsx';
import DropZone from '../components/DropZone.jsx';
import JobStatus from '../components/JobStatus.jsx';
import { Button, Field, Group, Segmented, Select, Slider, Switch } from '../components/ui.jsx';
import { useJob } from '../hooks/useJob.js';
import { useApp } from '../context/AppContext.jsx';
import { openFile, reveal, saveDraft, thumbUrl, upload } from '../lib/api.js';
import { bytes } from '../lib/format.js';

const QUALITY = [
  { value: 'lossless', label: 'Sem perda', d: 0 },
  { value: 'same', label: 'Igual a olho nu', d: 1 },
  { value: 'small', label: 'Menor', d: 2 },
  { value: 'custom', label: 'Ajustar' },
];
const MAX_W = [['0', 'Manter o tamanho'], ['3840', '3840px'], ['2560', '2560px'], ['1920', '1920px'], ['1280', '1280px'], ['1080', '1080px'], ['720', '720px']];
// o navegador mostra estes direto; o resto (TIFF, HEIC…) ganha miniatura do servidor
const BROWSER_OK = /^image\/(jpeg|png|gif|webp|avif|bmp|svg\+xml)$/;

let seq = 0;

export default function Images() {
  const { env, addRecent } = useApp();
  const job = useJob();
  const [items, setItems] = useState([]); // { key, name, size, preview, mid, info, state, result }
  const [q, setQ] = useState('same');
  const [distance, setDistance] = useState(1);
  const [effort, setEffort] = useState(7);
  const [losslessJpeg, setLosslessJpeg] = useState(true);
  const [maxW, setMaxW] = useState('0');
  const queue = useRef(Promise.resolve());
  const cjxl = !!(env && env.tools.cjxl);
  const d = q === 'custom' ? distance : QUALITY.find(x => x.value === q).d;

  const patch = (key, p) => setItems(list => list.map(it => (it.key === key ? { ...it, ...p } : it)));

  // envia um por vez para não brigar pelo disco
  const add = files => {
    const fresh = files.map(f => ({
      key: ++seq, file: f, name: f.name, size: f.size, state: 'uploading',
      isJpeg: /\.jpe?g$/i.test(f.name), preview: BROWSER_OK.test(f.type) ? URL.createObjectURL(f) : null,
    }));
    setItems(list => [...list, ...fresh]);
    for (const it of fresh) {
      queue.current = queue.current.then(async () => {
        try {
          const r = await upload(it.file);
          if (!r.hasVideo) throw new Error('Não é uma imagem.');
          patch(it.key, { mid: r.mid, info: r, state: 'ready', preview: it.preview || thumbUrl(r.mid, 0, 320) });
        } catch (e) { patch(it.key, { state: 'error', error: e.message }); }
      });
    }
  };
  const remove = key => setItems(list => list.filter(it => it.key !== key));
  const clearAll = () => { items.forEach(it => it.preview && it.preview.startsWith('blob:') && URL.revokeObjectURL(it.preview)); setItems([]); job.clear(); };

  // resultados do servidor voltam por mid
  useEffect(() => {
    const res = job.job ? job.job.results : [];
    if (!res.length) return;
    setItems(list => list.map(it => {
      const r = res.find(x => x.mid === it.mid);
      return r ? { ...it, state: r.error ? 'error' : 'done', result: r, error: r.error } : it;
    }));
  }, [job.job]);

  const ready = items.filter(it => it.mid && (it.state === 'ready' || it.state === 'done' || it.state === 'error'));
  const done = items.filter(it => it.state === 'done');
  const saved = useMemo(() => done.reduce((acc, it) => acc + (it.size - it.result.bytes), 0), [done]);
  const totalIn = done.reduce((a, it) => a + it.size, 0);
  const hasJpeg = items.some(it => it.isJpeg);
  const running = job.running;

  // rascunho → pasta de saída
  const save = async it => {
    try {
      const saved = await saveDraft(it.result.path);
      patch(it.key, { result: { ...it.result, ...saved, draft: false } });
      addRecent([{ kind: 'jxl', ...saved }]);
    } catch (e) { patch(it.key, { error: e.message }); }
  };
  const unsaved = done.filter(it => it.result.draft);
  const saveAll = async () => { for (const it of unsaved) await save(it); };

  const go = () => {
    setItems(list => list.map(it => (it.mid ? { ...it, state: 'working', result: null, error: null } : it)));
    job.start('/api/images', { mids: ready.map(it => it.mid), distance: d, effort, losslessJpeg: losslessJpeg && cjxl, maxWidth: +maxW, draft: true });
  };

  return (
    <div className="section" data-section="images">
      <SectionHeader title="Imagens para JPEG XL"
        actions={items.length > 0 && <Button icon={X} onClick={clearAll} disabled={running}>Limpar</Button>}>
        Fotos, prints, PNG, WebP e GIF animado. A mesma imagem, ocupando bem menos espaço. Confira o resultado e salve.
      </SectionHeader>

      <div className="work">
        <div className="work-main">
          <DropZone multiple compact={items.length > 0} accept="image/*,.jxl,.tif,.tiff,.heic,.avif"
            title={items.length ? 'Adicionar mais arquivos' : 'Solte as imagens aqui ou clique para escolher'}
            hint={items.length ? null : 'Pode mandar várias de uma vez. GIF animado vira JPEG XL animado.'} onFiles={add} />

          {items.length > 0 && (
            <ul className="files">
              {items.map(it => (
                <li key={it.key} className={`file is-${it.state}`}>
                  <div className="file-pv">{it.preview ? <img src={it.preview} alt="" loading="lazy" /> : <Loader className="spin" size={18} />}</div>
                  <div className="file-info">
                    <b title={it.name}>{it.name}</b>
                    <small className="file-meta">
                      <span className="num">{bytes(it.size)}</span>
                      {it.info && it.info.width ? <span className="num">{it.info.width}×{it.info.height}</span> : null}
                      {it.info && !it.info.isImage ? <span>animado</span> : null}
                    </small>
                    <FileState it={it} />
                  </div>
                  <div className="file-acts">
                    {it.state === 'done' && <button type="button" className="icon-btn" title="Abrir no visualizador" onClick={() => openFile(it.result.path).catch(() => {})}><ExternalLink size={16} /></button>}
                    {it.state === 'done' && (it.result.draft
                      ? <button type="button" className="icon-btn is-accent" title="Salvar na pasta de saída" onClick={() => save(it)}><Save size={16} /></button>
                      : <button type="button" className="icon-btn" title="Mostrar na pasta" onClick={() => reveal(it.result.path).catch(() => {})}><FolderSearch size={16} /></button>)}
                    {it.state !== 'done' && <button type="button" className="icon-btn" title="Tirar da lista" disabled={running} onClick={() => remove(it.key)}><X size={16} /></button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="panel">
          <Group title="Qualidade">
            <Segmented wide value={q} onChange={setQ} options={QUALITY} label="Qualidade" />
            {q === 'custom' && <Field label="Perda visual"><Slider min={0} max={6} step={0.1} value={distance} onChange={setDistance} format={v => (v === 0 ? 'sem perda' : v.toFixed(1))} /></Field>}
            <p className="field-hint">{d === 0 ? 'Pixel por pixel igual ao original.' : d <= 1 ? 'Diferença que não dá para ver.' : 'Arquivo bem menor; pode perder detalhe fino.'}</p>
          </Group>

          {hasJpeg && (
            <Group title="Fotos JPEG">
              <Switch checked={losslessJpeg && cjxl} disabled={!cjxl} onChange={setLosslessJpeg}
                label="Recompressão reversível"
                hint={cjxl ? 'Cerca de 20% menor sem tocar em um pixel, e dá para voltar ao JPEG original byte a byte.'
                  : 'Precisa do cjxl na pasta bin (o setup.ps1 baixa). Sem ele, o JPEG é recodificado.'} />
            </Group>
          )}

          <Group title="Ajustes">
            <Field label="Largura máxima">{id => <Select id={id} value={maxW} onChange={setMaxW} options={MAX_W.map(([value, label]) => ({ value, label }))} />}</Field>
            <Field label="Esforço" hint="Mais esforço, arquivo menor e mais demora."><Slider min={1} max={9} step={1} value={effort} onChange={setEffort} /></Field>
          </Group>

          <div className="panel-go">
            {done.length > 0 && totalIn > 0 && (
              <div className="savings">
                <b className="num">{saved >= 0 ? '−' : '+'}{Math.abs(Math.round((saved / totalIn) * 100))}%</b>
                <span>{done.length} {done.length === 1 ? 'arquivo' : 'arquivos'}, {bytes(Math.abs(saved))} {saved >= 0 ? 'economizados' : 'a mais'}</span>
              </div>
            )}
            {unsaved.length > 0 && !running && (
              <Button variant="accent" size="lg" icon={Save} className="btn-block" onClick={saveAll}>
                {unsaved.length === 1 ? 'Salvar o arquivo' : `Salvar os ${unsaved.length} arquivos`}
              </Button>
            )}
            <Button variant={unsaved.length && !running ? 'quiet' : 'accent'} size="lg" icon={Wand2} className="btn-block" disabled={running || !ready.length} onClick={go}>
              {done.length ? 'Converter de novo' : ready.length ? `Converter ${ready.length} ${ready.length === 1 ? 'arquivo' : 'arquivos'}` : 'Converter'}
            </Button>
            <JobStatus job={job.job} onCancel={job.cancel} />
          </div>
        </aside>
      </div>
    </div>
  );
}

function FileState({ it }) {
  if (it.state === 'uploading') return <span className="file-state"><Loader className="spin" size={13} />Lendo</span>;
  if (it.state === 'working') return <span className="file-state"><Loader className="spin" size={13} />Na fila</span>;
  if (it.state === 'error') return <span className="file-state is-err"><CircleAlert size={13} />{it.error}</span>;
  if (it.state === 'done') {
    const pct = Math.round((1 - it.result.bytes / it.size) * 100);
    return (
      <span className="file-state is-ok"><CircleCheck size={13} />
        <span className="num">{bytes(it.result.bytes)}</span>
        <em className={pct >= 0 ? 'down' : 'up'}>{pct >= 0 ? `−${pct}%` : `+${-pct}%`}</em>
        {it.result.mode === 'jpeg-reversivel' && <span className="tag">reversível</span>}
        {!it.result.draft && <span className="saved"><Check size={12} aria-hidden />salvo</span>}
      </span>
    );
  }
  return <span className="file-state">Pronto para converter</span>;
}
