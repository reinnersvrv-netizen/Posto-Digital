export default function KpiCard({ label, value, tone, onClick, active, hint }) {
  const clickable = typeof onClick === "function";
  return (
    <article
      className={`kpi-card ${tone || ""} ${clickable ? "clickable" : ""} ${active ? "active" : ""}`}
      onClick={onClick}
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={clickable ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); } } : undefined}
    >
      <span className="kpi-label">{label}</span>
      <strong>{value}</strong>
      {hint ? <small className="kpi-hint">{hint}</small> : null}
    </article>
  );
}
