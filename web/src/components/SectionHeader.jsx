export default function SectionHeader({ title, children, actions }) {
  return (
    <header className="sec-head">
      <div className="sec-title">
        <h1>{title}</h1>
        <p>{children}</p>
      </div>
      {actions && <div className="sec-actions">{actions}</div>}
    </header>
  );
}
