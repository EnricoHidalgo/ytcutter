import { Progress } from './ui.jsx';

// Barra de progresso, erro ou aviso do trabalho atual.
export default function JobStatus({ job, onCancel }) {
  if (!job) return null;
  const running = job.state === 'running' || job.state === 'starting';
  return (
    <div className="job" aria-live="polite">
      {running && <>
        <div className="job-top">
          <span>{job.step}{job.parts > 1 ? ` (${Math.min(job.part + 1, job.parts)} de ${job.parts})` : ''}</span>
          <span className="num">{job.pct > 0 ? Math.round(job.pct) + '%' : ''}</span>
        </div>
        <Progress value={job.pct} />
        <button type="button" className="link" onClick={onCancel}>Cancelar</button>
      </>}
      {job.state === 'error' && <p className="msg msg-err">{job.error}</p>}
      {job.state === 'cancelled' && <p className="msg">Cancelado.</p>}
      {job.note && <p className="msg">{job.note}</p>}
    </div>
  );
}
