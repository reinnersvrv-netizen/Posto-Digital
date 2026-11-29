import { useMemo } from "react";
import {
  Area,
  AreaChart,
  Brush,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import Header from "../components/Header";
import KpiCard from "../components/KpiCard";
import ChartCard from "../components/ChartCard";
import Loading from "../components/Loading";
import ErrorState from "../components/ErrorState";
import { useDashboard } from "../useDashboard";
import { useFilters } from "../filters";
import { exportCsv } from "../api";
import { brl, compact, compactAxis, monthLabel, dayLabel, shareOf } from "../format";
import {
  ChartGrid,
  HighlightBarChart,
  PbiTooltip,
  matchesViz,
  useViz,
  VizFilter
} from "../viz";
import ResultComposition from "../components/ResultComposition";

function sumTipo(rows, tipo) {
  return rows.filter((f) => f.tipo === tipo).reduce((s, f) => s + Number(f.valor || 0), 0);
}

function groupMensal(rows) {
  const map = new Map();
  rows.forEach((f) => {
    if (!map.has(f.mes)) map.set(f.mes, { mes: f.mes, receitas: 0, despesas: 0, lucro: 0, valor: 0 });
    const row = map.get(f.mes);
    if (f.tipo === "Receita") row.receitas += Number(f.valor || 0);
    else row.despesas += Number(f.valor || 0);
    row.lucro = Math.round((row.receitas - row.despesas) * 100) / 100;
    row.valor = row.lucro;
  });
  return [...map.values()].sort((a, b) => String(a.mes).localeCompare(b.mes));
}

function groupDia(rows) {
  const map = new Map();
  rows.forEach((f) => {
    const dia = f.dia;
    if (!dia) return;
    if (!map.has(dia)) map.set(dia, { dia, receitas: 0, despesas: 0, lucro: 0, valor: 0 });
    const row = map.get(dia);
    if (f.tipo === "Receita") row.receitas += Number(f.valor || 0);
    else row.despesas += Number(f.valor || 0);
    row.lucro = Math.round((row.receitas - row.despesas) * 100) / 100;
    row.valor = row.lucro;
  });
  return [...map.values()].sort((a, b) => String(a.dia).localeCompare(b.dia));
}

function groupCat(rows, tipo) {
  const map = new Map();
  rows.filter((f) => f.tipo === tipo).forEach((f) => {
    map.set(f.categoria, (map.get(f.categoria) || 0) + Number(f.valor || 0));
  });
  return [...map.entries()]
    .map(([categoria, valor]) => ({ categoria, valor: Math.round(valor * 100) / 100 }))
    .sort((a, b) => b.valor - a.valor);
}

function groupComposicao(rows) {
  const map = new Map();
  rows.forEach((f) => {
    const key = f.categoria || f.tipo;
    if (!map.has(key)) {
      map.set(key, { categoria: key, valor: 0, tipo: f.tipo });
    }
    const row = map.get(key);
    row.valor += Math.abs(Number(f.valor || 0));
    row.tipo = f.tipo;
  });
  return [...map.values()]
    .map((row) => ({
      ...row,
      valor: Math.round(row.valor * 100) / 100,
      cor: row.tipo === "Receita" ? "#16A34A" : "#DC2626"
    }))
    .sort((a, b) => b.valor - a.valor);
}

export default function Faturamento({ onMenu }) {
  const { data, loading, error, updating } = useDashboard("faturamento");
  const { refresh } = useFilters();
  const viz = useViz();

  const fatos = data?.fatos || [];
  const filtrados = useMemo(() => {
    if (!viz.sel) return fatos;
    return fatos.filter((f) => String(f[viz.sel.key]) === String(viz.sel.value));
  }, [fatos, viz.sel]);

  const kpis = useMemo(() => {
    const receitas = sumTipo(filtrados, "Receita");
    const despesas = sumTipo(filtrados, "Despesa");
    const lucro = Math.round((receitas - despesas) * 100) / 100;
    const vendas = filtrados.filter((f) => f.categoria === "Abastecimento").reduce((s, f) => s + Number(f.valor || 0), 0);
    const extras = receitas - vendas;
    const margem = receitas > 0 ? Math.round((lucro / receitas) * 1000) / 10 : 0;
    return { receitas, despesas, lucro, vendas, extras, margem };
  }, [filtrados]);

  const kpisAll = useMemo(() => {
    const receitas = sumTipo(fatos, "Receita");
    const despesas = sumTipo(fatos, "Despesa");
    return { receitas, despesas };
  }, [fatos]);

  const mensalFull = useMemo(() => groupMensal(fatos), [fatos]);
  const mensalSel = useMemo(() => groupMensal(filtrados), [filtrados]);
  const recFull = useMemo(() => groupCat(fatos, "Receita"), [fatos]);
  const recSel = useMemo(() => groupCat(filtrados, "Receita"), [filtrados]);
  const despFull = useMemo(() => groupCat(fatos, "Despesa"), [fatos]);
  const despSel = useMemo(() => groupCat(filtrados, "Despesa"), [filtrados]);
  const composicaoFull = useMemo(() => groupComposicao(fatos), [fatos]);
  const composicaoSel = useMemo(() => groupComposicao(filtrados), [filtrados]);
  const periodo = useMemo(() => {
    const receitas = sumTipo(fatos, "Receita");
    const despesas = sumTipo(fatos, "Despesa");
    const lucro = Math.round((receitas - despesas) * 100) / 100;
    const margem = receitas > 0 ? Math.round((lucro / receitas) * 1000) / 10 : 0;
    return { receitas, despesas, lucro, margem };
  }, [fatos]);
  const dias = useMemo(() => {
    if (viz.sel?.key !== "mes") return [];
    return groupDia(filtrados);
  }, [filtrados, viz.sel]);

  const extrato = useMemo(() => {
    return (data?.extrato || []).filter((row) => matchesViz(row, viz));
  }, [data, viz.sel]);

  if (loading) {
    return (
      <>
        <Header title="Faturamento" subtitle="Entradas, saídas e lucro do posto" onMenu={onMenu} />
        <Loading />
      </>
    );
  }

  if (error) {
    return (
      <>
        <Header title="Faturamento" subtitle="Entradas, saídas e lucro do posto" onMenu={onMenu} />
        <ErrorState message={error} onRetry={refresh} />
      </>
    );
  }

  if (!data) return null;

  function handleExport() {
    exportCsv("faturamento.csv", [
      { key: "data", label: "Data" },
      { key: "tipo", label: "Tipo" },
      { key: "categoria", label: "Categoria" },
      { key: "descricao", label: "Descrição" },
      { key: "origem", label: "Origem" },
      { key: "valor", label: "Valor" }
    ], extrato);
  }

  return (
    <>
      <Header
        title="Faturamento"
        subtitle="Resultado financeiro do período selecionado"
        onMenu={onMenu}
        onExport={handleExport}
      />
      <div className="page">
        {updating && <p className="updating-bar" style={{ marginBottom: 12 }}><span className="spinner" /> Atualizando...</p>}
        <VizFilter viz={viz} />

        <div className="slicer-bar">
          <div className="slicer-group">
            <span>Tipo</span>
            {["Receita", "Despesa"].map((tipo) => (
              <button
                key={tipo}
                type="button"
                className={`slicer-chip ${viz.isSelected("tipo", tipo) ? "active" : ""}`}
                onClick={() => viz.toggle("tipo", tipo)}
              >
                {tipo}
              </button>
            ))}
          </div>
          <div className="slicer-group">
            <span>Categoria</span>
            {["Abastecimento", "Conveniência", "Compra de combustível", "Folha de pagamento", "Aluguel"].map((cat) => (
              <button
                key={cat}
                type="button"
                className={`slicer-chip ${viz.isSelected("categoria", cat) ? "active" : ""}`}
                onClick={() => viz.toggle("categoria", cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="kpi-grid">
          <KpiCard label="Receitas" value={brl(kpis.receitas)} tone="ok" hint={viz.sel ? shareOf(kpis.receitas, kpisAll.receitas) : null} active={viz.isSelected("tipo", "Receita")} onClick={() => viz.toggle("tipo", "Receita")} />
          <KpiCard label="Vendas de combustível" value={brl(kpis.vendas)} hint={viz.sel ? shareOf(kpis.vendas, kpisAll.receitas) : null} active={viz.isSelected("categoria", "Abastecimento")} onClick={() => viz.toggle("categoria", "Abastecimento")} />
          <KpiCard label="Receitas extras" value={brl(kpis.extras)} />
          <KpiCard label="Despesas" value={brl(kpis.despesas)} tone="warn" hint={viz.sel ? shareOf(kpis.despesas, kpisAll.despesas) : null} active={viz.isSelected("tipo", "Despesa")} onClick={() => viz.toggle("tipo", "Despesa")} />
          <KpiCard label="Lucro" value={brl(kpis.lucro)} tone={kpis.lucro >= 0 ? "ok" : "bad"} />
          <KpiCard label="Margem" value={`${compact(kpis.margem)}%`} tone={kpis.lucro >= 0 ? "ok" : "bad"} />
        </div>

        <div className="charts-grid">
          <ChartCard className="span-2" title="Resultado mensal" live={viz.sel?.key === "mes"} isEmpty={!mensalSel.length}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={mensalSel} onClick={viz.pick("mes")}>
                <ChartGrid />
                <XAxis dataKey="mes" tickFormatter={monthLabel} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} minTickGap={12} height={32} />
                <YAxis width={48} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} tickFormatter={compactAxis} />
                <Tooltip content={<PbiTooltip labelFormatter={monthLabel} valueFormatter={(v) => brl(v)} />} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="receitas" stroke="#16A34A" fill="#dcfce7" name="Receitas" cursor="pointer" />
                <Area type="monotone" dataKey="despesas" stroke="#DC2626" fill="#fee2e2" name="Despesas" cursor="pointer" />
                <Area type="monotone" dataKey="lucro" stroke="#2563EB" fill="#dbeafe" name="Lucro" cursor="pointer" />
                {mensalSel.length > 3 ? <Brush dataKey="mes" height={20} tickFormatter={monthLabel} /> : null}
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>

          {dias.length > 0 && (
            <ChartCard className="span-2" title={`Detalhe diário · ${monthLabel(viz.sel.value)}`} live>
              <HighlightBarChart
                full={dias}
                filtered={dias}
                categoryKey="dia"
                valueKey="lucro"
                color="#2563EB"
                viz={viz}
                formatLabel={dayLabel}
                formatValue={(v) => brl(v)}
                name="Lucro do dia"
              />
            </ChartCard>
          )}

          <ChartCard
            className="span-2 fluid"
            title="Composição do resultado"
            hint="Receitas menos despesas. Clique uma categoria para filtrar os demais gráficos."
            live={Boolean(viz.sel)}
            isEmpty={!composicaoFull.length}
          >
            <ResultComposition
              data={composicaoFull}
              filtered={composicaoSel}
              viz={viz}
              periodo={periodo}
            />
          </ChartCard>

          <ChartCard title="Receitas por categoria" live={viz.sel?.key === "categoria"} isEmpty={!recFull.length}>
            <HighlightBarChart
              full={recFull}
              filtered={recSel}
              categoryKey="categoria"
              valueKey="valor"
              color="#16A34A"
              viz={viz}
              layout="vertical"
              formatValue={(v) => brl(v)}
              name="Receita"
            />
          </ChartCard>

          <ChartCard title="Despesas por categoria" live={viz.sel?.key === "categoria"} isEmpty={!despFull.length}>
            <HighlightBarChart
              full={despFull}
              filtered={despSel}
              categoryKey="categoria"
              valueKey="valor"
              color="#DC2626"
              viz={viz}
              layout="vertical"
              formatValue={(v) => brl(v)}
              name="Despesa"
            />
          </ChartCard>

          <ChartCard className="span-2" title="Lucro mensal" live={viz.sel?.key === "mes"} isEmpty={!mensalFull.length}>
            <HighlightBarChart
              full={mensalFull}
              filtered={mensalSel}
              categoryKey="mes"
              valueKey="lucro"
              color="#2563EB"
              viz={viz}
              formatLabel={monthLabel}
              formatValue={(v) => brl(v)}
              name="Lucro"
            />
          </ChartCard>
        </div>

        <section className="insight-card" style={{ marginTop: 14 }}>
          <header><h3>Leitura do período</h3></header>
          <div className="insights">
            {(data.insights || []).map((text) => (
              <div className="insight" key={text}>{text}</div>
            ))}
          </div>
        </section>

        <section className="table-card" style={{ marginTop: 14 }}>
          <header><h3>Extrato financeiro</h3></header>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Tipo</th>
                  <th>Categoria</th>
                  <th>Descrição</th>
                  <th>Origem</th>
                  <th>Valor</th>
                </tr>
              </thead>
              <tbody>
                {!extrato.length && (
                  <tr><td colSpan={6}>Nenhum lançamento para os filtros selecionados.</td></tr>
                )}
                {extrato.map((row) => (
                  <tr
                    key={row.id}
                    className="row-hot-able"
                    onClick={() => viz.toggle("categoria", row.categoria)}
                  >
                    <td>{dayLabel(row.data) || row.data}</td>
                    <td><span className={`badge ${row.tipo === "Receita" ? "ok" : "critico"}`}>{row.tipo}</span></td>
                    <td>{row.categoria}</td>
                    <td>{row.descricao}</td>
                    <td>{row.origem}</td>
                    <td>{brl(row.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
