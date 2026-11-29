import { brl } from "../format";
import { formatSelValue } from "../viz";

const RECEITA_TONES = ["#166534", "#16A34A", "#22C55E", "#86EFAC"];
const DESPESA_TONES = ["#991B1B", "#DC2626", "#F97316", "#FB7185", "#FCA5A5"];

function pctOf(part, total) {
  const base = Math.abs(Number(total || 0));
  if (!base) return 0;
  return Math.round((Math.abs(Number(part || 0)) / base) * 1000) / 10;
}

function pctText(part, total) {
  return `${pctOf(part, total).toLocaleString("pt-BR")}%`;
}

function toneRows(rows, tones) {
  return rows.map((row, index) => ({
    ...row,
    cor: tones[index % tones.length]
  }));
}

function MixBar({ rows, total, viz, matches }) {
  if (!rows.length || !(total > 0)) return null;
  return (
    <div className="result-comp-mix" role="img">
      {rows.map((row) => (
        <button
          key={row.categoria}
          type="button"
          title={`${row.categoria}: ${brl(row.valor)} (${pctText(row.valor, total)})`}
          style={{
            flexGrow: Math.max(Number(row.valor || 0), 0.4),
            flexBasis: 0,
            background: row.cor,
            opacity: viz.sel && !matches(row) ? 0.22 : 1
          }}
          onClick={() => viz.toggle("categoria", row.categoria)}
        />
      ))}
    </div>
  );
}

function CategoryList({ rows, movimento, tipoTotal, viz, matches }) {
  return (
    <div className="result-comp-list" role="list">
      {rows.map((row) => {
        const active = Boolean(viz.sel && matches(row));
        const dimmed = Boolean(viz.sel && !matches(row));
        return (
          <button
            key={row.categoria}
            type="button"
            role="listitem"
            className={`result-comp-row ${active ? "active" : ""} ${dimmed ? "dimmed" : ""}`}
            onClick={() => viz.toggle("categoria", row.categoria)}
          >
            <i style={{ background: row.cor }} />
            <span className="result-comp-name">{row.categoria}</span>
            <span className="result-comp-track" aria-hidden="true">
              <span style={{ width: `${pctOf(row.valor, tipoTotal)}%`, background: row.cor }} />
            </span>
            <b className="result-comp-pct">{pctText(row.valor, movimento)}</b>
            <b className="result-comp-val">{brl(row.valor)}</b>
          </button>
        );
      })}
    </div>
  );
}

export default function ResultComposition({ data, filtered, viz, periodo }) {
  const all = (data || []).filter((row) => Math.abs(Number(row.valor || 0)) > 0);
  const receitasRows = toneRows(all.filter((row) => row.tipo === "Receita"), RECEITA_TONES);
  const despesasRows = toneRows(all.filter((row) => row.tipo === "Despesa"), DESPESA_TONES);
  const receitas = Number(periodo?.receitas || 0);
  const despesas = Number(periodo?.despesas || 0);
  const lucro = Number(periodo?.lucro || 0);
  const margem = Number(periodo?.margem || 0);
  const movimento = receitas + despesas;
  const filtMap = filtered
    ? new Map(filtered.map((row) => [String(row.categoria), Number(row.valor || 0)]))
    : null;

  function matches(row) {
    if (!viz.sel) return true;
    if (viz.sel.key === "categoria") return String(viz.sel.value) === String(row.categoria);
    if (viz.sel.key === "tipo") return String(viz.sel.value) === String(row.tipo);
    if (filtMap) return (filtMap.get(String(row.categoria)) || 0) > 0;
    return true;
  }

  const selectedRow = viz.sel?.key === "categoria"
    ? [...receitasRows, ...despesasRows].find((row) => String(row.categoria) === String(viz.sel.value))
    : null;
  const tipoTotal = selectedRow?.tipo === "Receita" ? receitas : selectedRow?.tipo === "Despesa" ? despesas : 0;

  return (
    <div className="result-comp">
      <div className="result-comp-bridge">
        <button
          type="button"
          className={`result-comp-tile ok ${viz.isSelected("tipo", "Receita") ? "active" : ""}`}
          onClick={() => viz.toggle("tipo", "Receita")}
        >
          <span>Receitas</span>
          <strong>{brl(receitas)}</strong>
          <em>{pctText(receitas, movimento)} do movimento</em>
        </button>
        <span className="result-comp-op" aria-hidden="true">−</span>
        <button
          type="button"
          className={`result-comp-tile warn ${viz.isSelected("tipo", "Despesa") ? "active" : ""}`}
          onClick={() => viz.toggle("tipo", "Despesa")}
        >
          <span>Despesas</span>
          <strong>{brl(despesas)}</strong>
          <em>{pctText(despesas, movimento)} do movimento</em>
        </button>
        <span className="result-comp-op" aria-hidden="true">=</span>
        <div className={`result-comp-tile result ${lucro >= 0 ? "ok" : "bad"}`}>
          <span>Lucro</span>
          <strong>{brl(lucro)}</strong>
          <em>Margem {margem.toLocaleString("pt-BR")}%</em>
        </div>
      </div>

      {selectedRow ? (
        <div className="result-comp-focus">
          <i style={{ background: selectedRow.cor }} />
          <div>
            <strong>{selectedRow.categoria}</strong>
            <span>
              {pctText(selectedRow.valor, movimento)} do resultado
              {tipoTotal > 0 ? ` · ${pctText(selectedRow.valor, tipoTotal)} das ${selectedRow.tipo === "Receita" ? "receitas" : "despesas"}` : ""}
            </span>
          </div>
          <b>{brl(selectedRow.valor)}</b>
        </div>
      ) : viz.sel ? (
        <div className="result-comp-focus muted">
          <div>
            <strong>{formatSelValue(viz.sel)}</strong>
            <span>Filtro aplicado aos demais gráficos</span>
          </div>
        </div>
      ) : null}

      <div className="result-comp-groups">
        <section className="result-comp-group">
          <header>
            <h4>Receitas</h4>
            <span>{brl(receitas)}</span>
          </header>
          <MixBar rows={receitasRows} total={receitas} viz={viz} matches={matches} />
          <CategoryList
            rows={receitasRows}
            movimento={movimento}
            tipoTotal={receitas}
            viz={viz}
            matches={matches}
          />
        </section>

        <section className="result-comp-group">
          <header>
            <h4>Despesas</h4>
            <span>{brl(despesas)}</span>
          </header>
          <MixBar rows={despesasRows} total={despesas} viz={viz} matches={matches} />
          <CategoryList
            rows={despesasRows}
            movimento={movimento}
            tipoTotal={despesas}
            viz={viz}
            matches={matches}
          />
        </section>
      </div>
    </div>
  );
}
