// Tira de filme com o corte: o mesmo desenho do ícone do .exe.
export default function Logo({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" aria-hidden className="logo">
      <rect width="256" height="256" rx="58" fill="#24262E" />
      <rect x="24" y="72" width="208" height="112" fill="#F1BA2C" />
      {[34, 64, 94, 124, 154, 184, 214].map(x => (
        <g key={x} fill="#24262E"><rect x={x} y="80" width="14" height="14" /><rect x={x} y="162" width="14" height="14" /></g>
      ))}
      <line x1="52" y1="214" x2="204" y2="42" stroke="#E0472F" strokeWidth="22" strokeLinecap="round" />
    </svg>
  );
}
