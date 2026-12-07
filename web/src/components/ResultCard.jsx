import { useState } from 'react';
import { Check, ExternalLink, FolderSearch, Music, Save } from 'lucide-react';
import { fileUrl, openFile, reveal, saveDraft } from '../lib/api.js';
import { bytes } from '../lib/format.js';

const KIND = { mp4: 'MP4', mp3: 'MP3', gif: 'GIF', jxl: 'JPEG XL' };

// Arquivo gerado: prévia, tamanho e ações. Rascunho só vai para a pasta ao clicar em Salvar.
export default function ResultCard({ r, onSaved }) {
  const [noPreview, setNoPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const u = fileUrl(r.path);

  const save = async () => {
    setBusy(true); setErr('');
    try { onSaved(r.path, { kind: r.kind, ...(await saveDraft(r.path)) }); } catch (e) { setErr(e.message); }
    setBusy(false);
  };

  let pv;
  if (r.kind === 'mp4') pv = <video src={u + '#t=0.1'} muted loop playsInline preload="metadata" onMouseEnter={e => e.target.play()} onMouseLeave={e => e.target.pause()} />;
  else if (r.kind === 'mp3') pv = <div className="result-audio"><Music size={26} aria-hidden /><audio src={u} controls preload="none" /></div>;
  else if (noPreview) pv = <p className="result-nopv">Sem prévia de JPEG XL aqui. Use Abrir para ver no visualizador de fotos.</p>;
  else pv = <img src={u} alt="" onError={() => setNoPreview(true)} />;

  return (
    <article className={`result ${r.draft ? 'is-draft' : ''}`}>
      <div className="result-pv">{pv}<span className={`kind kind-${r.kind}`}>{KIND[r.kind]}</span></div>
      <div className="result-info">
        <b title={r.name}>{r.name}</b>
        <small><span className="num">{bytes(r.bytes)}</span>{r.draft ? <span className="state">ainda não salvo</span> : <span className="state is-saved"><Check size={13} aria-hidden />salvo</span>}</small>
        <div className="result-acts">
          {r.draft
            ? <button type="button" className="btn btn-accent btn-sm" onClick={save} disabled={busy}><Save size={15} aria-hidden />{busy ? 'Salvando…' : 'Salvar'}</button>
            : <button type="button" className="btn btn-quiet btn-sm" onClick={() => reveal(r.path).catch(e => setErr(e.message))}><FolderSearch size={15} aria-hidden />Mostrar na pasta</button>}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => openFile(r.path).catch(e => setErr(e.message))}><ExternalLink size={15} aria-hidden />Abrir</button>
        </div>
        {err && <p className="msg msg-err">{err}</p>}
      </div>
    </article>
  );
}
