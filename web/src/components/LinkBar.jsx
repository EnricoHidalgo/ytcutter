import { useState } from 'react';
import { ClipboardPaste, Link2 } from 'lucide-react';

// Campo do link do YouTube com botão de colar.
export default function LinkBar({ onSubmit, busy, disabled, big, placeholder = 'Cole o link de um vídeo do YouTube' }) {
  const [url, setUrl] = useState('');
  const submit = v => { const s = (v ?? url).trim(); if (s) onSubmit(s); };
  const paste = async () => {
    try { const t = (await navigator.clipboard.readText()).trim(); if (t) { setUrl(t); submit(t); } } catch (_) {}
  };
  return (
    <form className={`linkbar ${big ? 'linkbar-big' : ''}`} onSubmit={e => { e.preventDefault(); submit(); }}>
      <Link2 className="linkbar-icon" size={big ? 22 : 18} aria-hidden />
      <input value={url} onChange={e => setUrl(e.target.value)} placeholder={placeholder} spellCheck={false}
        aria-label="Link do YouTube" disabled={disabled} />
      <button type="button" className="btn btn-ghost" onClick={paste} disabled={disabled || busy} title="Colar da área de transferência">
        <ClipboardPaste size={16} aria-hidden />Colar
      </button>
      <button type="submit" className="btn btn-accent" disabled={disabled || busy || !url.trim()}>{busy ? 'Buscando…' : 'Carregar'}</button>
    </form>
  );
}
