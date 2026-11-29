import { CHART_COLORS } from "../format";
import { relatedValue } from "../viz";

function pctOf(part, total) {
  const base = Math.abs(Number(total || 0));
  if (!base) return 0;
  return Math.round((Math.abs(Number(part || 0)) / base) * 1000) / 10;
}

function pctText(part, total) {
  return `${pctOf(part, total).toLocaleString("pt-BR")}%`;
}

export default function MixBreakdown({
  data,
  categoryKey,
  valueKey,
  viz,
  formatValue,
  colors = CHART_COLORS,
  colorFor
}) {
  const rows = (data || [])
    .filter((row) => Math.abs(Number(row[valueKey] || 0)) > 0)
    .map((row, index) => ({
      ...row,
      cor: colorFor ? colorFor(row, index) : (row.cor || colors[index % colors.length])
    }))
    .sort((a, b) => Math.abs(Number(b[valueKey] || 0)) - Math.abs(Number(a[valueKey] || 0)));
  const total = rows.reduce((sum, row) => sum + Math.abs(Number(row[valueKey] || 0)), 0);

  function matches(row) {
    if (!viz.sel) return true;
    const related = relatedValue(row, viz.sel);
    if (related != null) return String(related) === String(viz.sel.value);
    if (viz.sel.key === categoryKey) return String(row[categoryKey]) === String(viz.sel.value);
    return true;
  }

  const focusRow = viz.sel?.key === categoryKey
    ? rows.find((row) => String(row[categoryKey]) === String(viz.sel.value))
    : null;

  return (
    <div className="mix-break">
      {focusRow ? (
        <div className="result-comp-focus">
          <i style={{ background: focusRow.cor }} />
          <div>
            <strong>{String(focusRow[categoryKey])}</strong>
            <span>{pctText(focusRow[valueKey], total)} do total</span>
          </div>
          <b>{formatValue ? formatValue(focusRow[valueKey]) : focusRow[valueKey]}</b>
        </div>
      ) : null}

      <div className="result-comp-mix" role="img">
        {rows.map((row) => (
          <button
            key={String(row[categoryKey])}
            type="button"
            title={`${row[categoryKey]}: ${formatValue ? formatValue(row[valueKey]) : row[valueKey]} (${pctText(row[valueKey], total)})`}
            style={{
              flexGrow: Math.max(Math.abs(Number(row[valueKey] || 0)), 0.4),
              flexBasis: 0,
              background: row.cor,
              opacity: viz.sel && !matches(row) ? 0.22 : 1
            }}
            onClick={() => viz.toggle(categoryKey, row[categoryKey])}
          />
        ))}
      </div>

      <div className="mix-break-list" role="list">
        {rows.map((row) => {
          const active = Boolean(viz.sel && matches(row) && (viz.sel.key === categoryKey || relatedValue(row, viz.sel) != null));
          const dimmed = Boolean(viz.sel && !matches(row));
          return (
            <button
              key={String(row[categoryKey])}
              type="button"
              role="listitem"
              className={`result-comp-row ${active ? "active" : ""} ${dimmed ? "dimmed" : ""}`}
              onClick={() => viz.toggle(categoryKey, row[categoryKey])}
            >
              <i style={{ background: row.cor }} />
              <span className="result-comp-name">{row[categoryKey]}</span>
              <span className="result-comp-track" aria-hidden="true">
                <span style={{ width: `${pctOf(row[valueKey], total)}%`, background: row.cor }} />
              </span>
              <b className="result-comp-pct">{pctText(row[valueKey], total)}</b>
              <b className="result-comp-val">{formatValue ? formatValue(row[valueKey]) : row[valueKey]}</b>
            </button>
          );
        })}
      </div>
    </div>
  );
}
