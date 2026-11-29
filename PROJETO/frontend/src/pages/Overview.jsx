import {
  Area,
  AreaChart,
  Brush,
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
import { useDashboard } from "../useDashboard";
import { useFilters } from "../filters";
import { brl, liters, compact, compactAxis, monthLabel, dayLabel, shareOf, formatHora, withPeriod } from "../format";
import {
  ChartGrid,
  ChartPlot,
  InteractiveBarChart,
  InteractiveDualBarChart,
  PbiTooltip,
  SlicerBar,
  chartShare,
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

export default function Overview({ onMenu }) {
  const { data, loading, error, updating } = useDashboard("overview");
  const { refresh } = useFilters();
  const viz = useViz();

  if (loading) {
    return (
      <>
        <Header title="Visão gerencial" subtitle="Panorama da operação" onMenu={onMenu} />
        <Loading />
      </>
    );
  }

  if (error) {
    return (
      <>
        <Header title="Visão gerencial" subtitle="Panorama da operação" onMenu={onMenu} />
        <ErrorState message={error} onRetry={refresh} />
      </>
    );
  }

  if (!data) {
    return (
      <>
        <Header title="Visão gerencial" subtitle="Panorama da operação" onMenu={onMenu} />
        <ErrorState message="Não foi possível carregar os dados. Verifique a conexão com o servidor." onRetry={refresh} />
      </>
    );
  }

  const k = data.kpis;
  const c = data.charts;
  const fluxo = withPeriod(c.fluxoHorario);
  const fatShare = chartShare(c.faturamentoMensal, "mes", "faturamento", viz)
    || chartShare(c.abastecimentosDiarios, "data", "faturamento", viz)
    || chartShare(c.combustivelFat, "combustivel", "faturamento", viz);
  const litShare = chartShare(c.faturamentoMensal, "mes", "litros", viz)
    || chartShare(c.combustivelFat, "combustivel", "litros", viz);
  const abastShare = chartShare(c.faturamentoMensal, "mes", "abastecimentos", viz)
    || chartShare(c.abastecimentosDiarios, "data", "quantidade", viz);
  const ocorShare = chartShare(c.ocorrenciasGravidade, "gravidade", "total", viz);
  const estShare = chartShare(c.estoque, "combustivel", "estoque_atual", viz);
  const statusShare = chartShare(c.atendimentosStatus, "status", "total", viz);

  return (
    <>
      <Header title="Visão gerencial" subtitle="Panorama da operação no período selecionado" onMenu={onMenu} />
      <div className="page">
        {updating && <p className="updating-bar" style={{ marginBottom: 12 }}><span className="spinner" /> Atualizando...</p>}
        <VizFilter viz={viz} />
        <SlicerBar
          viz={viz}
          groups={[
            { label: "Combustível", key: "combustivel", values: uniqueValues(c.estoque, "combustivel") },
            { label: "Status", key: "status", values: uniqueValues(c.atendimentosStatus, "status") },
            { label: "Gravidade", key: "gravidade", values: uniqueValues(c.ocorrenciasGravidade, "gravidade") }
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
          <KpiCard label="Faturamento" value={brl(fatShare ? fatShare.value : k.faturamento)} hint={fatShare ? shareOf(fatShare.value, fatShare.total) : null} active={Boolean(fatShare)} />
          <KpiCard label="Litros vendidos" value={liters(litShare ? litShare.value : k.litros)} hint={litShare ? shareOf(litShare.value, litShare.total) : null} active={Boolean(litShare)} />
          <KpiCard label="Abastecimentos" value={compact(abastShare ? abastShare.value : k.abastecimentos)} hint={abastShare ? shareOf(abastShare.value, abastShare.total) : null} active={Boolean(abastShare)} />
          <KpiCard label="Ticket médio" value={brl(k.ticketMedio)} />
          <KpiCard label="Ocorrências" value={compact(ocorShare ? ocorShare.value : k.ocorrencias)} hint={ocorShare ? shareOf(ocorShare.value, ocorShare.total) : (statusShare ? shareOf(statusShare.value, statusShare.total) : null)} active={Boolean(ocorShare)} />
          <KpiCard label="Estoque disponível" value={liters(estShare ? estShare.value : k.estoqueDisponivel)} hint={estShare ? shareOf(estShare.value, estShare.total) : null} active={Boolean(estShare)} />
        </div>

        <div className="charts-grid">
          <ChartCard className="span-2" title="Faturamento por mês" hint="Clique um mês para filtrar os demais visuais" live={viz.sel?.key === "mes"} isEmpty={!c.faturamentoMensal?.length}>
            <ChartPlot share={chartShare(c.faturamentoMensal, "mes", "faturamento", viz)}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={c.faturamentoMensal} onClick={viz.pick("mes")}>
                  <ChartGrid />
                  <XAxis dataKey="mes" tickFormatter={monthLabel} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} minTickGap={12} height={32} />
                  <YAxis width={48} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} tickFormatter={compactAxis} />
                  <Tooltip content={<PbiTooltip labelFormatter={monthLabel} valueFormatter={(v) => brl(v)} totalBase={seriesTotal(c.faturamentoMensal, "faturamento")} />} />
                  <Area type="monotone" dataKey="faturamento" stroke="#2563EB" fill="#dbeafe" name="Faturamento" cursor="pointer" />
                  {c.faturamentoMensal?.length > 4 ? <Brush dataKey="mes" height={20} tickFormatter={monthLabel} /> : null}
                </AreaChart>
              </ResponsiveContainer>
            </ChartPlot>
          </ChartCard>

          <ChartCard title="Abastecimentos por dia" hint="Clique um dia para ver a participação" live={viz.sel?.key === "data"} isEmpty={!c.abastecimentosDiarios?.length}>
            <ChartPlot share={chartShare(c.abastecimentosDiarios, "data", "quantidade", viz)}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={c.abastecimentosDiarios} onClick={viz.pick("data")}>
                  <ChartGrid />
                  <XAxis dataKey="data" tickFormatter={dayLabel} interval="preserveStartEnd" minTickGap={28} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} height={32} />
                  <YAxis width={40} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} tickFormatter={compactAxis} />
                  <Tooltip content={<PbiTooltip labelFormatter={dayLabel} totalBase={seriesTotal(c.abastecimentosDiarios, "quantidade")} />} />
                  <Line type="monotone" dataKey="quantidade" stroke="#0EA5E9" dot={false} activeDot={{ r: 5 }} name="Abastecimentos" cursor="pointer" />
                  {c.abastecimentosDiarios?.length > 12 ? <Brush dataKey="data" height={20} tickFormatter={dayLabel} /> : null}
                </LineChart>
              </ResponsiveContainer>
            </ChartPlot>
          </ChartCard>

          <ChartCard className="fluid" title="Atendimentos por status" hint="Participação no total de atendimentos" live={viz.sel?.key === "status"} isEmpty={!c.atendimentosStatus?.length}>
            <MixBreakdown
              data={c.atendimentosStatus}
              categoryKey="status"
              valueKey="total"
              viz={viz}
              formatValue={(v) => compact(v)}
            />
          </ChartCard>

          <ChartCard className="fluid" title="Faturamento por combustível" hint="Participação no faturamento do período" live={viz.sel?.key === "combustivel"} isEmpty={!c.combustivelFat?.length}>
            <MixBreakdown
              data={c.combustivelFat}
              categoryKey="combustivel"
              valueKey="faturamento"
              viz={viz}
              formatValue={(v) => brl(v)}
            />
          </ChartCard>

          <ChartCard title="Fluxo de veículos por horário" hint="Clique uma hora para filtrar" live={viz.sel?.key === "hora" || viz.sel?.key === "periodo"} isEmpty={!fluxo?.length}>
            <InteractiveBarChart
              data={fluxo}
              categoryKey="hora"
              valueKey="veiculos"
              color="#2563EB"
              viz={viz}
              formatLabel={formatHora}
              name="Veículos"
            />
          </ChartCard>

          <ChartCard className="fluid" title="Ocorrências por gravidade" hint="Participação no total de ocorrências" live={viz.sel?.key === "gravidade"} isEmpty={!c.ocorrenciasGravidade?.length}>
            <MixBreakdown
              data={c.ocorrenciasGravidade}
              categoryKey="gravidade"
              valueKey="total"
              viz={viz}
              formatValue={(v) => compact(v)}
              colorFor={(row) => GRAV_COLORS[row.gravidade] || "#64748B"}
            />
          </ChartCard>

          <ChartCard className="span-2" title="Estoque atual x estoque mínimo" hint="Clique um combustível para filtrar" live={viz.sel?.key === "combustivel"} isEmpty={!c.estoque?.length}>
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
        </div>

        <section className="insight-card" style={{ marginTop: 14 }}>
          <header><h3>Leitura do período</h3></header>
          <div className="insights">
            {(data.insights || []).length === 0 && <p>Nenhum insight disponível para os filtros selecionados.</p>}
            {(data.insights || []).map((text) => (
              <div className="insight" key={text}>{text}</div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
