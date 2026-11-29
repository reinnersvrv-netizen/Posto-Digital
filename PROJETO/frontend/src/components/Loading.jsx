export default function Loading() {
  return (
    <div className="page loading-page">
      <div className="kpi-grid">
        {Array.from({ length: 6 }).map((_, i) => (
          <div className="kpi-card skeleton" key={i}>
            <span>carregando</span>
            <strong>0000</strong>
          </div>
        ))}
      </div>
      <div className="charts-grid">
        <div className="chart-card skeleton" style={{ height: 280 }} />
        <div className="chart-card skeleton" style={{ height: 280 }} />
        <div className="chart-card skeleton" style={{ height: 280 }} />
        <div className="chart-card skeleton" style={{ height: 280 }} />
      </div>
    </div>
  );
}
