import {
  Bar,
  BarChart,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import Header from "../components/Header";
import KpiCard from "../components/KpiCard";
import ChartCard from "../components/ChartCard";
import MixBreakdown from "../components/MixBreakdown";
import Loading from "../components/Loading";
import ErrorState from "../components/ErrorState";
import StatusBadge from "../components/StatusBadge";
import { useDashboard } from "../useDashboard";
import { useFilters } from "../filters";
import { exportCsv } from "../api";
import { compact, compactAxis, liters, dayLabel, monthLabel, shareOf } from "../format";
import {
  ChartGrid,
  ChartPlot,
  InteractiveDualBarChart,
  InteractiveBarChart,
  PbiTooltip,
  SlicerBar,
  chartShare,
  matchesViz,
  relatedValue,
  seriesTotal,
  uniqueValues,
  useViz,
  VizFilter
} from "../viz";

const FUEL_COLORS = ["#2563EB", "#0EA5E9", "#16A34A", "#F59E0B"];

export default function Logistics({ onMenu }) {
  const { data, loading, error, updating } = useDashboard("logistics");
  const { refresh } = useFilters();
  const viz = useViz();

  if (loading) {
    return (
      <>
        <Header title="Logística" subtitle="Estoque, consumo e reposição de combustíveis" onMenu={onMenu} />
        <Loading />
      </>
    );
  }

  if (error) {
    return (
      <>
        <Header title="Logística" subtitle="Estoque, consumo e reposição de combustíveis" onMenu={onMenu} />
        <ErrorState message={error} onRetry={refresh} />
      </>
    );
  }

  if (!data) return null;

  const k = data.kpis;
  const c = data.charts;
  const tabela = (data.tabela || []).filter((row) => matchesViz(row, viz));
  const fuelKeys = [...new Set((c.consumoMensal || []).map((row) => row.combustivel))];
  const monthlyStacked = Object.values((c.consumoMensal || []).reduce((acc, row) => {
    if (!acc[row.mes]) acc[row.mes] = { mes: row.mes };
    acc[row.mes][row.combustivel] = Number(row.consumo || 0);
    return acc;
  }, {}));
  const monthlyTotals = monthlyStacked.map((row) => ({
    mes: row.mes,
    consumo: fuelKeys.reduce((sum, fuel) => sum + Number(row[fuel] || 0), 0)
  }));
  const estShare = chartShare(c.estoque, "combustivel", "estoque_atual", viz);
  const entShare = chartShare(c.entradasSaidas, "combustivel", "entradas", viz);
  const saiShare = chartShare(c.entradasSaidas, "combustivel", "saidas", viz);
  const consDiaShare = chartShare(c.consumoDiario, "data", "consumo", viz);
  const consMesShare = chartShare(monthlyTotals, "mes", "consumo", viz);

  function handleExport() {
    exportCsv("alertas-reposicao.csv", [
      { key: "combustivel", label: "Combustível" },
      { key: "estoque_atual", label: "Estoque atual" },
      { key: "estoque_minimo", label: "Estoque mínimo" },
      { key: "consumo_dia", label: "Consumo/dia" },
      { key: "dias_estoque", label: "Dias de estoque" },
      { key: "status", label: "Status" },
      { key: "recomendacao", label: "Recomendação" }
    ], tabela);
  }

  return (
    <>
      <Header title="Logística" subtitle="Estoque, consumo e reposição de combustíveis no período" onMenu={onMenu} onExport={handleExport} />
      <div className="page">
        {updating && <p className="updating-bar" style={{ marginBottom: 12 }}><span className="spinner" /> Atualizando...</p>}
        <VizFilter viz={viz} />
        <SlicerBar
          viz={viz}
          groups={[
            { label: "Combustível", key: "combustivel", values: uniqueValues(c.estoque, "combustivel") },
            { label: "Status", key: "status", values: uniqueValues(c.estoque, "status") }
          ]}
        />

        {(data.alertas || []).length > 0 && (
          <div className="alerts">
            {data.alertas.map((a) => (
              <div
                className={`alert-banner ${a.nivel} clickable ${viz.isSelected("combustivel", a.combustivel) ? "row-hot" : ""}`}
                key={`${a.titulo}-${a.combustivel}`}
                onClick={() => viz.toggle("combustivel", a.combustivel)}
              >
                <div>
                  <strong>{a.titulo} · {a.combustivel}</strong>
                  <div>Estoque: {liters(a.estoqueAtual)} · Mínimo: {liters(a.estoqueMinimo)}</div>
                </div>
                <small>{a.mensagem}</small>
              </div>
            ))}
          </div>
        )}

        <div className="kpi-grid">
          <KpiCard label="Estoque atual" value={liters(estShare ? estShare.value : k.estoqueAtual)} hint={estShare ? shareOf(estShare.value, estShare.total) : null} active={Boolean(estShare)} />
          <KpiCard label="Consumo médio diário" value={liters(k.consumoMedioDiario)} hint={consDiaShare ? shareOf(consDiaShare.value, consDiaShare.total) : (consMesShare ? shareOf(consMesShare.value, consMesShare.total) : null)} active={Boolean(consDiaShare || consMesShare)} />
          <KpiCard label="Dias de estoque" value={compact(k.diasEstoque, "dias")} />
          <KpiCard label="Entradas" value={liters(entShare ? entShare.value : k.entradas)} hint={entShare ? shareOf(entShare.value, entShare.total) : null} active={Boolean(entShare)} />
          <KpiCard label="Saídas" value={liters(saiShare ? saiShare.value : k.saidas)} hint={saiShare ? shareOf(saiShare.value, saiShare.total) : null} active={Boolean(saiShare)} />
          <KpiCard label="Produtos críticos" value={compact(k.produtosCriticos)} active={viz.isSelected("status", "CRÍTICO")} onClick={() => viz.toggle("status", "CRÍTICO")} />
        </div>

        <div className="charts-grid">
          <ChartCard className="fluid" title="Composição do estoque" hint="Participação de cada combustível no tanque" live={viz.sel?.key === "combustivel"} isEmpty={!c.estoque?.length}>
            <MixBreakdown
              data={c.estoque}
              categoryKey="combustivel"
              valueKey="estoque_atual"
              viz={viz}
              formatValue={(v) => liters(v)}
            />
          </ChartCard>

          <ChartCard title="Estoque atual x mínimo" hint="Clique um combustível para filtrar" live={viz.sel?.key === "combustivel" || viz.sel?.key === "status"} isEmpty={!c.estoque?.length}>
            <InteractiveDualBarChart
              data={c.estoque}
              categoryKey="combustivel"
              viz={viz}
              formatValue={(v) => liters(v)}
              series={[
                { dataKey: "estoque_atual", name: "Atual", color: "#2563EB" },
                { dataKey: "estoque_minimo", name: "Mínimo", color: "#F59E0B" }
              ]}
            />
          </ChartCard>

          <ChartCard title="Entradas x saídas" live={viz.sel?.key === "combustivel"} isEmpty={!c.entradasSaidas?.length}>
            <InteractiveDualBarChart
              data={c.entradasSaidas}
              categoryKey="combustivel"
              viz={viz}
              formatValue={(v) => liters(v)}
              series={[
                { dataKey: "entradas", name: "Entradas", color: "#16A34A" },
                { dataKey: "saidas", name: "Saídas", color: "#DC2626" }
              ]}
            />
          </ChartCard>

          <ChartCard title="Consumo diário" live={viz.sel?.key === "data"} isEmpty={!c.consumoDiario?.length}>
            <ChartPlot share={chartShare(c.consumoDiario, "data", "consumo", viz)}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={c.consumoDiario} onClick={viz.pick("data")}>
                  <ChartGrid />
                  <XAxis dataKey="data" tickFormatter={dayLabel} interval="preserveStartEnd" minTickGap={28} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} height={32} />
                  <YAxis width={48} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} tickFormatter={compactAxis} />
                  <Tooltip content={<PbiTooltip labelFormatter={dayLabel} valueFormatter={(v) => liters(v)} totalBase={seriesTotal(c.consumoDiario, "consumo")} />} />
                  <Line type="monotone" dataKey="consumo" stroke="#2563EB" dot={false} name="Litros" cursor="pointer" />
                </LineChart>
              </ResponsiveContainer>
            </ChartPlot>
          </ChartCard>

          <ChartCard className="span-2" title="Consumo mensal" hint="Clique a cor do combustível para filtrar" live={viz.sel?.key === "mes" || viz.sel?.key === "combustivel"} isEmpty={!c.consumoMensal?.length}>
            <ChartPlot share={chartShare(monthlyTotals, "mes", "consumo", viz)}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyStacked}>
                  <ChartGrid />
                  <XAxis dataKey="mes" tickFormatter={monthLabel} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} minTickGap={12} height={32} />
                  <YAxis width={48} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} tickFormatter={compactAxis} />
                  <Tooltip content={<PbiTooltip labelFormatter={monthLabel} valueFormatter={(v) => liters(v)} totalBase={seriesTotal(monthlyTotals, "consumo")} />} />
                  {fuelKeys.map((fuel, i) => (
                    <Bar
                      key={fuel}
                      dataKey={fuel}
                      stackId="c"
                      name={fuel}
                      fill={FUEL_COLORS[i % FUEL_COLORS.length]}
                      radius={[4, 4, 0, 0]}
                      cursor="pointer"
                    >
                      {monthlyStacked.map((row) => (
                        <Cell
                          key={`${fuel}-${row.mes}`}
                          cursor="pointer"
                          fillOpacity={viz.dim("combustivel", fuel, { combustivel: fuel, mes: row.mes })}
                          onClick={() => viz.toggle("combustivel", fuel)}
                        />
                      ))}
                    </Bar>
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </ChartPlot>
          </ChartCard>

          <ChartCard className="span-2" title="Prazo médio por fornecedor" live={viz.sel?.key === "nome"} isEmpty={!c.fornecedores?.length}>
            <InteractiveBarChart
              data={c.fornecedores}
              categoryKey="nome"
              valueKey="prazo_medio_dias"
              color="#071B3B"
              viz={viz}
              layout="vertical"
              name="Prazo (dias)"
            />
          </ChartCard>
        </div>

        <section className="table-card" style={{ marginTop: 14 }}>
          <header><h3>Alertas de reposição</h3></header>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Combustível</th>
                  <th>Estoque atual</th>
                  <th>Estoque mínimo</th>
                  <th>Consumo/dia</th>
                  <th>Dias de estoque</th>
                  <th>Status</th>
                  <th>Recomendação</th>
                </tr>
              </thead>
              <tbody>
                {!tabela.length && (
                  <tr><td colSpan={7}>Nenhum dado encontrado para os filtros selecionados.</td></tr>
                )}
                {tabela.map((row) => (
                  <tr
                    key={row.combustivel}
                    className={`row-hot-able ${viz.sel && String(relatedValue(row, viz.sel)) === String(viz.sel.value) ? "row-hot" : ""}`}
                    onClick={() => viz.toggle("combustivel", row.combustivel)}
                  >
                    <td>{row.combustivel}</td>
                    <td>{liters(row.estoque_atual)}</td>
                    <td>{liters(row.estoque_minimo)}</td>
                    <td>{liters(row.consumo_dia)}</td>
                    <td>{row.dias_estoque ?? "—"}</td>
                    <td><StatusBadge value={row.status} /></td>
                    <td>{row.recomendacao}</td>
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
