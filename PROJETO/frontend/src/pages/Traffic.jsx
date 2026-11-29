import Header from "../components/Header";
import KpiCard from "../components/KpiCard";
import ChartCard from "../components/ChartCard";
import Loading from "../components/Loading";
import ErrorState from "../components/ErrorState";
import { useDashboard } from "../useDashboard";
import { useFilters } from "../filters";
import { brl, compact, minutes, shareOf, formatHora, withPeriod } from "../format";
import {
  InteractiveBarChart,
  InteractiveDualBarChart,
  SlicerBar,
  chartShare,
  uniqueValues,
  useViz,
  VizFilter
} from "../viz";

const PERIODS = ["Madrugada", "Manhã", "Tarde", "Noite"];
const DAYS = [
  { full: "Domingo", short: "Dom" },
  { full: "Segunda", short: "Seg" },
  { full: "Terça", short: "Ter" },
  { full: "Quarta", short: "Qua" },
  { full: "Quinta", short: "Qui" },
  { full: "Sexta", short: "Sex" },
  { full: "Sábado", short: "Sáb" }
];

function Heatmap({ rows, viz }) {
  const max = Math.max(1, ...(rows || []).map((r) => Number(r.volume || 0)));
  function value(day, period) {
    return Number((rows || []).find((r) => r.dia === day && r.periodo === period)?.volume || 0);
  }
  function bg(v) {
    const t = v / max;
    const alpha = 0.12 + t * 0.85;
    return `rgba(37, 99, 235, ${alpha})`;
  }
  function color(v) {
    return v / max > 0.55 ? "#fff" : "#071B3B";
  }

  if (!rows?.length) {
    return <p>Nenhum dado encontrado para os filtros selecionados.</p>;
  }

  return (
    <div className="heatmap-wrap">
      <div className="heatmap">
        <div />
        {PERIODS.map((period) => (
          <div className="heat-head" key={period}>
            <button type="button" onClick={() => viz.toggle("periodo", period)}>{period}</button>
          </div>
        ))}
        {DAYS.flatMap((day) => [
          <div className="heat-label" key={`${day.short}-l`}>
            <button type="button" onClick={() => viz.toggle("dia", day.short)}>{day.short}</button>
          </div>,
          ...PERIODS.map((period) => {
            const v = value(day.full, period);
            const row = { dia: day.short, periodo: period };
            const active = viz.isSelected("periodo", period) || viz.isSelected("dia", day.short);
            return (
              <button
                type="button"
                className={`heat-cell ${active ? "active" : ""}`}
                key={`${day.short}-${period}`}
                style={{ background: bg(v), color: color(v), opacity: viz.dim("periodo", period, row) }}
                title={`${day.full} · ${period}: ${v}`}
                onClick={() => viz.toggle("periodo", period)}
              >
                {v}
              </button>
            );
          })
        ])}
      </div>
    </div>
  );
}

export default function Traffic({ onMenu }) {
  const { data, loading, error, updating } = useDashboard("traffic");
  const { refresh } = useFilters();
  const viz = useViz();

  if (loading) {
    return (
      <>
        <Header title="Tráfego e atendimento" subtitle="Fluxo de veículos, filas e desempenho das bombas" onMenu={onMenu} />
        <Loading />
      </>
    );
  }

  if (error) {
    return (
      <>
        <Header title="Tráfego e atendimento" subtitle="Fluxo de veículos, filas e desempenho das bombas" onMenu={onMenu} />
        <ErrorState message={error} onRetry={refresh} />
      </>
    );
  }

  if (!data) return null;

  const k = data.kpis;
  const c = data.charts;
  const porHora = withPeriod(c.porHora);
  const picoHora = (porHora || []).reduce((best, row) => (
    !best || Number(row.veiculos || 0) > Number(best.veiculos || 0) ? row : best
  ), null);
  const vehShare = chartShare(porHora, "hora", "veiculos", viz)
    || chartShare(c.porDia, "dia", "veiculos", viz)
    || chartShare(c.porPeriodo, "periodo", "veiculos", viz)
    || chartShare(c.porBomba, "bomba", "atendimentos", viz);
  const tempoShare = chartShare(c.porBomba, "bomba", "tempo_medio", viz);
  const filaShare = chartShare(c.porBomba, "bomba", "tempo_fila", viz);

  return (
    <>
      <Header title="Tráfego e atendimento" subtitle="Fluxo de veículos, filas e desempenho das bombas no período" onMenu={onMenu} />
      <div className="page">
        {updating && <p className="updating-bar" style={{ marginBottom: 12 }}><span className="spinner" /> Atualizando...</p>}
        <VizFilter viz={viz} />
        <SlicerBar
          viz={viz}
          groups={[
            { label: "Período", key: "periodo", values: PERIODS },
            { label: "Bomba", key: "bomba", values: uniqueValues(c.porBomba, "bomba") }
          ]}
        />
        <div className="kpi-grid kpi-4">
          <KpiCard label="Total de veículos" value={compact(vehShare ? vehShare.value : k.totalVeiculos)} hint={vehShare ? shareOf(vehShare.value, vehShare.total) : null} active={Boolean(vehShare)} />
          <KpiCard
            label="Pico de fluxo"
            value={`${k.picoFluxo} (${compact(k.picoVolume)})`}
            active={picoHora ? viz.isSelected("hora", picoHora.hora) : false}
            onClick={() => picoHora && viz.toggle("hora", picoHora.hora)}
          />
          <KpiCard label="Tempo médio de atendimento" value={minutes(tempoShare ? tempoShare.value : k.tempoMedioAtendimento)} active={Boolean(tempoShare)} />
          <KpiCard label="Tempo médio de fila" value={minutes(filaShare ? filaShare.value : k.tempoMedioFila)} active={Boolean(filaShare)} />
        </div>

        <div className="charts-grid">
          <ChartCard title="Veículos por hora" hint="Clique uma hora. Período também destaca a faixa." live={viz.sel?.key === "hora" || viz.sel?.key === "periodo"} isEmpty={!porHora?.length}>
            <InteractiveBarChart
              data={porHora}
              categoryKey="hora"
              valueKey="veiculos"
              color="#2563EB"
              viz={viz}
              formatLabel={formatHora}
              name="Veículos"
            />
          </ChartCard>

          <ChartCard title="Veículos por dia" hint="Clique um dia da semana" live={viz.sel?.key === "dia"} isEmpty={!c.porDia?.length}>
            <InteractiveBarChart
              data={c.porDia}
              categoryKey="dia"
              valueKey="veiculos"
              color="#0EA5E9"
              viz={viz}
              name="Veículos"
            />
          </ChartCard>

          <ChartCard title="Fluxo por período" live={viz.sel?.key === "periodo"} isEmpty={!c.porPeriodo?.length}>
            <InteractiveBarChart
              data={c.porPeriodo}
              categoryKey="periodo"
              valueKey="veiculos"
              color="#16A34A"
              viz={viz}
              name="Veículos"
            />
          </ChartCard>

          <ChartCard title="Atendimentos por bomba" hint="Clique a bomba para ver faturamento e tempo" live={viz.sel?.key === "bomba"} isEmpty={!c.porBomba?.length}>
            <InteractiveBarChart
              data={c.porBomba}
              categoryKey="bomba"
              valueKey="atendimentos"
              color="#2563EB"
              viz={viz}
              name="Atendimentos"
            />
          </ChartCard>

          <ChartCard title="Faturamento por bomba" live={viz.sel?.key === "bomba"} isEmpty={!c.porBomba?.length}>
            <InteractiveBarChart
              data={c.porBomba}
              categoryKey="bomba"
              valueKey="faturamento"
              color="#F59E0B"
              viz={viz}
              formatValue={(v) => brl(v)}
              name="Faturamento"
            />
          </ChartCard>

          <ChartCard title="Tempo médio por bomba" live={viz.sel?.key === "bomba"} isEmpty={!c.porBomba?.length}>
            <InteractiveDualBarChart
              data={c.porBomba}
              categoryKey="bomba"
              viz={viz}
              series={[
                { dataKey: "tempo_medio", name: "Atendimento (min)", color: "#0EA5E9" },
                { dataKey: "tempo_fila", name: "Fila (min)", color: "#64748B" }
              ]}
            />
          </ChartCard>
        </div>

        <section className={`chart-card ${viz.sel?.key === "periodo" || viz.sel?.key === "dia" ? "live" : ""}`} style={{ marginTop: 14 }}>
          <header>
            <div>
              <h3>Mapa de calor · dia da semana × período</h3>
              <p className="chart-hint">Clique o dia, o período ou a célula. Azul mais forte = maior volume.</p>
            </div>
          </header>
          <Heatmap rows={c.heatmap} viz={viz} />
        </section>
      </div>
    </>
  );
}
