import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';

// Área para soltar ou escolher arquivos.
export default function DropZone({ onFiles, accept, multiple, title, hint, compact }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const take = list => { const files = [...(list || [])]; if (files.length) onFiles(multiple ? files : [files[0]]); };
  return (
    <div className={`drop ${over ? 'is-over' : ''} ${compact ? 'drop-compact' : ''}`}
      onClick={() => input.current.click()}
      onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && input.current.click()}
      onDragOver={e => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}
      role="button" tabIndex={0}>
      <span className="drop-icon"><Upload size={compact ? 18 : 24} aria-hidden /></span>
      <span className="drop-text"><b>{title}</b>{hint && <small>{hint}</small>}</span>
      <input ref={input} type="file" accept={accept} multiple={multiple} hidden onChange={e => { take(e.target.files); e.target.value = ''; }} />
    </div>
  );
}
