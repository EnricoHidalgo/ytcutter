import { useCallback, useMemo, useState } from 'react';
import { Download as DownloadIcon, Film, Music, X } from 'lucide-react';
import SectionHeader from '../components/SectionHeader.jsx';
import LinkBar from '../components/LinkBar.jsx';
import Editor from '../components/Editor.jsx';
import JobStatus from '../components/JobStatus.jsx';
import ResultCard from '../components/ResultCard.jsx';
import { Button, ChoiceCards, Field, Group, Select } from '../components/ui.jsx';
import { useSource } from '../hooks/useSource.js';
import { useJob } from '../hooks/useJob.js';
import { useApp } from '../context/AppContext.jsx';
import { fmt } from '../lib/format.js';

const AUDIO_Q = [
  { value: 'alta', label: '320 kbps (máxima)' },
  { value: 'media', label: '~190 kbps (recomendado)' },
  { value: 'leve', label: '~130 kbps (leve)' },
];

export default function Download({ active }) {
  const { env } = useApp();
  const src = useSource();
  const job = useJob();
  const [what, setWhat] = useState('video');
  const [height, setHeight] = useState('');
  const [audioQ, setAudioQ] = useState('media');
  const [sel, setSel] = useState({ inPt: 0, outPt: 0, whole: true });
  const onChange = useCallback(s => setSel(s), []);
  const s = src.source;

  const heights = useMemo(() => {
    const hs = s && s.heights && s.heights.length ? s.heights : [1080, 720, 480, 360];
    return hs.map(h => ({ value: String(h), label: h >= 2160 ? `${h}p (4K)` : h >= 1440 ? `${h}p (2K)` : `${h}p` }));
  }, [s]);
  const h = height && heights.some(o => o.value === height) ? height : (heights.find(o => +o.value <= 1080) || heights[0] || {}).value;

  const len = sel.whole ? (s ? s.duration : 0) : sel.outPt - sel.inPt;
  const go = () => job.start('/api/export', {
    source: { kind: 'yt', id: s.id, title: s.title, duration: s.duration, fps: s.fps, height: what === 'video' ? +h : null },
    whole: sel.whole, start: sel.inPt, end: sel.outPt, look: {},
    formats: what === 'video' ? { mp4: { height: 0, crf: 18 } } : { mp3: { quality: audioQ } },
  });

  return (
    <div className="section" data-section="download">
      <SectionHeader title="Baixar do YouTube"
        actions={s && <Button icon={X} onClick={() => { src.clear(); job.clear(); }}>Outro vídeo</Button>}>
        Vídeo com som ou só o áudio, inteiro ou só um trecho, cortado no décimo de segundo.
      </SectionHeader>

      {!s && (
        <div className="start">
          <LinkBar big onSubmit={src.loadLink} busy={!!src.busy} disabled={env && !env.tools.ytdlp}
            placeholder={env && !env.tools.ytdlp ? 'O yt-dlp não foi encontrado. Rode o setup.ps1.' : undefined} />
          {src.error && <p className="msg msg-err">{src.error}</p>}
          <p className="start-note">Serve link de vídeo, Shorts e live que já terminou. Depois de carregar, dá para escolher só um trecho.</p>
        </div>
      )}

      {s && (
        <div className="work">
          <div className="work-main">
            <div className="media-title"><b>{s.title}</b>{s.uploader && <span>{s.uploader}</span>}<span className="num">{fmt(s.duration, 0)}</span></div>
            <Editor source={s} active={active} onChange={onChange} />
          </div>

          <aside className="panel">
            <Group title="O que baixar">
              <ChoiceCards value={what} onChange={setWhat} label="Tipo de arquivo" options={[
                { value: 'video', label: 'Vídeo', hint: 'MP4 com som', icon: Film },
                { value: 'audio', label: 'Áudio', hint: 'MP3', icon: Music },
              ]} />
            </Group>
            <Group title="Qualidade">
              {what === 'video'
                ? <Field label="Resolução">{id => <Select id={id} value={h} onChange={setHeight} options={heights} />}</Field>
                : <Field label="MP3">{id => <Select id={id} value={audioQ} onChange={setAudioQ} options={AUDIO_Q} />}</Field>}
            </Group>

            <div className="panel-go">
              <p className="summary">
                {sel.whole ? 'Vídeo inteiro' : 'Trecho'} de <b className="num">{fmt(len)}</b>
                {what === 'video' ? <> em <b>{h}p</b></> : <> em <b>MP3</b></>}.
              </p>
              <Button variant="accent" size="lg" icon={DownloadIcon} className="btn-block" disabled={job.running || !(len > 0)} onClick={go}>
                {sel.whole ? 'Baixar' : 'Baixar trecho'}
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
