// Peças pequenas de interface, usadas em todas as seções.
import { useId } from 'react';

export function Button({ variant = 'quiet', size, icon: Icon, children, className = '', ...rest }) {
  return (
    <button type="button" className={`btn btn-${variant} ${size ? 'btn-' + size : ''} ${className}`} {...rest}>
      {Icon && <Icon size={size === 'lg' ? 18 : 16} strokeWidth={2} aria-hidden />}
      {children}
    </button>
  );
}

export function Segmented({ value, onChange, options, label, wide, size }) {
  return (
    <div className={`seg ${wide ? 'seg-wide' : ''} ${size ? 'seg-' + size : ''}`} role="radiogroup" aria-label={label}>
      {options.map(o => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} disabled={o.disabled}
          onClick={() => onChange(o.value)} title={o.title}>
          {o.icon && <o.icon size={15} aria-hidden />}{o.label}
        </button>
      ))}
    </div>
  );
}

// cartões grandes de escolha (ex.: Vídeo ou Áudio)
export function ChoiceCards({ value, onChange, options, label }) {
  return (
    <div className="choices" role="radiogroup" aria-label={label}>
      {options.map(o => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} disabled={o.disabled} onClick={() => onChange(o.value)}>
          {o.icon && <span className="choice-icon"><o.icon size={18} aria-hidden /></span>}
          <span className="choice-text"><b>{o.label}</b><small>{o.hint}</small></span>
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children, hint }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-ctl">{typeof children === 'function' ? children(id) : children}</div>
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

export function Select({ value, onChange, options, ...rest }) {
  return (
    <div className="select">
      <select value={value} onChange={e => onChange(e.target.value)} {...rest}>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

export function Slider({ value, onChange, min, max, step, format, ...rest }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="slider">
      <input type="range" min={min} max={max} step={step} value={value} style={{ '--p': pct + '%' }}
        onChange={e => onChange(+e.target.value)} {...rest} />
      <output>{format ? format(value) : value}</output>
    </div>
  );
}

export function Switch({ checked, onChange, label, hint, disabled }) {
  return (
    <label className={`switch ${disabled ? 'is-disabled' : ''}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} />
      <span className="switch-track" aria-hidden><span /></span>
      <span className="switch-text"><b>{label}</b>{hint && <small>{hint}</small>}</span>
    </label>
  );
}

export function Group({ title, children, aside }) {
  return (
    <section className="group">
      <header className="group-head"><h3>{title}</h3>{aside}</header>
      {children}
    </section>
  );
}

export function Progress({ value }) {
  const ind = !(value > 0);
  return <div className={`progress ${ind ? 'is-waiting' : ''}`}><div style={{ width: ind ? undefined : value + '%' }} /></div>;
}
