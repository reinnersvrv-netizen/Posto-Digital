import EmptyState from "./EmptyState";

export default function ChartCard({ title, children, isEmpty, className = "", action, hint, live }) {
  return (
    <section className={`chart-card ${live ? "live" : ""} ${className}`}>
      <header>
        <div>
          <h3>{title}</h3>
          {hint ? <p className="chart-hint">{hint}</p> : null}
        </div>
        {action}
      </header>
      <div className="chart-body">
        {isEmpty ? <EmptyState compact /> : children}
      </div>
    </section>
  );
}
