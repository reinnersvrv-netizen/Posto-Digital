import {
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
import { compact, minutes, dateTimeLabel, shareOf, formatHora, withPeriod } from "../format";
import {
  ChartGrid,
  ChartPlot,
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

const GRAV_COLORS = {
  Crítica: "#DC2626",
  Alta: "#EA580C",
  Média: "#F59E0B",
  Baixa: "#16A34A"
};

export default function Security({ onMenu }) {
  const { data, loading, error, updating } = useDashboard("security");
  const { refresh } = useFilters();
  const viz = useViz();

  if (loading) {
    return (
      <>
        <Header title="Segurança" subtitle="Ocorrências, gravidade e tempo de resposta" onMenu={onMenu} />
        <Loading />
      </>
    );
  }

  if (error) {
    return (
      <>
        <Header title="Segurança" subtitle="Ocorrências, gravidade e tempo de resposta" onMenu={onMenu} />
        <ErrorState message={error} onRetry={refresh} />
      </>
    );
  }

  if (!data) return null;

  const k = data.kpis;
  const c = data.charts;
  const tabela = (data.tabela || []).filter((row) => matchesViz(row, viz));
  const porHorario = withPeriod(c.porHorario);
  const totShare = chartShare(c.porTipo, "tipo", "total", viz)
    || chartShare(c.porLocal, "local", "total", viz)
    || chartShare(c.porGravidade, "gravidade", "total", viz)
    || chartShare(porHorario, "hora", "total", viz);
  const critShare = viz.isSelected("gravidade", "Crítica")
    ? chartShare(c.porGravidade, "gravidade", "total", viz)
    : null;
  const statusShare = chartShare(
    [
      { status: "Resolvida", total: k.resolvidas },
      { status: "Aberta", total: k.abertas }
    ],
    "status",
    "total",
    viz
  );

  function handleExport() {
    exportCsv("ocorrencias.csv", [
      { key: "data_hora", label: "Data/hora", value: (r) => dateTimeLabel(r.data_hora) },
      { key: "tipo", label: "Tipo" },
      { key: "local", label: "Local" },
      { key: "gravidade", label: "Gravidade" },
      { key: "tempo_resposta", label: "Tempo resposta (min)" },
      { key: "status", label: "Status" }
    ], tabela);
  }

  return (
    <>
      <Header title="Segurança" subtitle="Ocorrências, gravidade e tempo de resposta no período" onMenu={onMenu} onExport={handleExport} />
      <div className="page">
        {updating && <p className="updating-bar" style={{ marginBottom: 12 }}><span className="spinner" /> Atualizando...</p>}
        <VizFilter viz={viz} />
        <SlicerBar
          viz={viz}
          groups={[
            { label: "Gravidade", key: "gravidade", values: uniqueValues(c.porGravidade, "gravidade") },
            { label: "Status", key: "status", values: uniqueValues(data.tabela, "status") },
            { label: "Tipo", key: "tipo", values: uniqueValues(c.porTipo, "tipo") }
          ]}
        />
        <div className="kpi-grid kpi-5">
          <KpiCard label="Total de ocorrências" value={compact(totShare ? totShare.value : k.total)} hint={totShare ? shareOf(totShare.value, totShare.total) : null} active={Boolean(totShare)} />
          <KpiCard label="Ocorrências críticas" value={compact(k.criticas)} hint={critShare ? shareOf(critShare.value, critShare.total) : null} active={viz.isSelected("gravidade", "Crítica")} onClick={() => viz.toggle("gravidade", "Crítica")} />
          <KpiCard label="Tempo médio de resposta" value={minutes(k.tempoMedioResposta)} />
          <KpiCard label="Resolvidas" value={compact(k.resolvidas)} hint={viz.isSelected("status", "Resolvida") && statusShare ? shareOf(statusShare.value, statusShare.total) : null} active={viz.isSelected("status", "Resolvida")} onClick={() => viz.toggle("status", "Resolvida")} />
          <KpiCard label="Abertas" value={compact(k.abertas)} hint={viz.isSelected("status", "Aberta") && statusShare ? shareOf(statusShare.value, statusShare.total) : null} active={viz.isSelected("status", "Aberta")} onClick={() => viz.toggle("status", "Aberta")} />
        </div>

        <div className="charts-grid">
          <ChartCard title="Ocorrências por tipo" hint="Clique um tipo para filtrar a tabela" live={viz.sel?.key === "tipo"} isEmpty={!c.porTipo?.length}>
            <InteractiveBarChart
              data={c.porTipo}
              categoryKey="tipo"
              valueKey="total"
              color="#2563EB"
              viz={viz}
              layout="vertical"
              name="Total"
            />
          </ChartCard>

          <ChartCard title="Ocorrências por local" live={viz.sel?.key === "local"} isEmpty={!c.porLocal?.length}>
            <InteractiveBarChart
              data={c.porLocal}
              categoryKey="local"
              valueKey="total"
              color="#0EA5E9"
              viz={viz}
              layout="vertical"
              name="Total"
            />
          </ChartCard>

          <ChartCard className="fluid" title="Ocorrências por gravidade" hint="Participação no total de ocorrências" live={viz.sel?.key === "gravidade"} isEmpty={!c.porGravidade?.length}>
            <MixBreakdown
              data={c.porGravidade}
              categoryKey="gravidade"
              valueKey="total"
              viz={viz}
              formatValue={(v) => compact(v)}
              colorFor={(row) => GRAV_COLORS[row.gravidade] || "#64748B"}
            />
          </ChartCard>

          <ChartCard title="Ocorrências por horário" hint="Clique uma hora para filtrar a tabela" live={viz.sel?.key === "hora" || viz.sel?.key === "periodo"} isEmpty={!porHorario?.length}>
            <ChartPlot share={chartShare(porHorario, "hora", "total", viz)}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={porHorario} onClick={viz.pick("hora")}>
                  <ChartGrid />
                  <XAxis dataKey="hora" tickFormatter={formatHora} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={20} height={32} />
                  <YAxis width={36} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} />
                  <Tooltip content={<PbiTooltip labelFormatter={formatHora} totalBase={seriesTotal(porHorario, "total")} />} />
                  <Line type="monotone" dataKey="total" stroke="#DC2626" name="Ocorrências" cursor="pointer" />
                </LineChart>
              </ResponsiveContainer>
            </ChartPlot>
          </ChartCard>

          <ChartCard className="span-2" title="Tempo médio de resposta por tipo" live={viz.sel?.key === "tipo"} isEmpty={!c.porTipoTempo?.length}>
            <InteractiveBarChart
              data={c.porTipoTempo}
              categoryKey="tipo"
              valueKey="tempo_medio"
              color="#F59E0B"
              viz={viz}
              name="Minutos"
            />
          </ChartCard>
        </div>

        <section className="table-card" style={{ marginTop: 14 }}>
          <header><h3>Acompanhamento de ocorrências</h3></header>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Data/hora</th>
                  <th>Tipo</th>
                  <th>Local</th>
                  <th>Gravidade</th>
                  <th>Tempo resposta</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {!tabela.length && (
                  <tr><td colSpan={6}>Nenhum dado encontrado para os filtros selecionados.</td></tr>
                )}
                {tabela.map((row, idx) => (
                  <tr
                    key={`${row.data_hora}-${idx}`}
                    className={`row-hot-able ${viz.sel && String(relatedValue(row, viz.sel)) === String(viz.sel.value) ? "row-hot" : ""}`}
                    onClick={() => viz.toggle("tipo", row.tipo)}
                  >
                    <td>{dateTimeLabel(row.data_hora)}</td>
                    <td>{row.tipo}</td>
                    <td>{row.local}</td>
                    <td><StatusBadge value={row.gravidade} /></td>
                    <td>{minutes(row.tempo_resposta)}</td>
                    <td><StatusBadge value={row.status} /></td>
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
