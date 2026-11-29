import Header from "../components/Header";
import KpiCard from "../components/KpiCard";
import ChartCard from "../components/ChartCard";
import MixBreakdown from "../components/MixBreakdown";
import Loading from "../components/Loading";
import ErrorState from "../components/ErrorState";
import { useDashboard } from "../useDashboard";
import { useFilters } from "../filters";
import { exportCsv } from "../api";
import { brl, liters, compact, shareOf } from "../format";
import {
  InteractiveBarChart,
  SlicerBar,
  chartShare,
  matchesViz,
  uniqueValues,
  useViz,
  VizFilter
} from "../viz";

export default function Customers({ onMenu }) {
  const { data, loading, error, updating } = useDashboard("customers");
  const { refresh } = useFilters();
  const viz = useViz();

  if (loading) {
    return (
      <>
        <Header title="Clientes e vendas" subtitle="Perfil, recorrência e desempenho comercial" onMenu={onMenu} />
        <Loading />
      </>
    );
  }

  if (error) {
    return (
      <>
        <Header title="Clientes e vendas" subtitle="Perfil, recorrência e desempenho comercial" onMenu={onMenu} />
        <ErrorState message={error} onRetry={refresh} />
      </>
    );
  }

  if (!data) return null;

  const k = data.kpis;
  const c = data.charts;
  const pagamento = (c.pagamento || []).map((row) => ({ ...row, pagamento: row.name }));
  const tabela = (data.tabela || []).filter((row) => matchesViz(row, viz));
  const cliShare = chartShare(c.porPerfil, "perfil", "total", viz)
    || chartShare(c.topClientes, "nome", "faturamento", viz);
  const recShare = chartShare(c.recorrentes, "name", "value", viz);
  const fatShare = chartShare(c.faturamentoCombustivel, "combustivel", "faturamento", viz)
    || chartShare(c.topClientes, "nome", "faturamento", viz)
    || chartShare(pagamento, "pagamento", "faturamento", viz)
    || chartShare(data.tabela, "perfil", "faturamento", viz);
  const litShare = chartShare(c.litrosCombustivel, "combustivel", "litros", viz)
    || chartShare(c.topClientes, "nome", "litros", viz)
    || chartShare(data.tabela, "perfil", "litros", viz);

  function handleExport() {
    exportCsv("desempenho-perfil.csv", [
      { key: "perfil", label: "Perfil" },
      { key: "clientes", label: "Clientes" },
      { key: "abastecimentos", label: "Abastecimentos" },
      { key: "litros", label: "Litros" },
      { key: "faturamento", label: "Faturamento" },
      { key: "ticket_medio", label: "Ticket médio" }
    ], tabela);
  }

  return (
    <>
      <Header title="Clientes e vendas" subtitle="Perfil, recorrência e desempenho comercial do período" onMenu={onMenu} onExport={handleExport} />
      <div className="page">
        {updating && <p className="updating-bar" style={{ marginBottom: 12 }}><span className="spinner" /> Atualizando...</p>}
        <VizFilter viz={viz} />
        <SlicerBar
          viz={viz}
          groups={[
            { label: "Perfil", key: "perfil", values: uniqueValues(c.porPerfil, "perfil") },
            { label: "Combustível", key: "combustivel", values: uniqueValues(c.faturamentoCombustivel, "combustivel") },
            { label: "Pagamento", key: "pagamento", values: uniqueValues(pagamento, "pagamento") }
          ]}
        />
        <div className="kpi-grid">
          <KpiCard label="Clientes ativos" value={compact(cliShare && viz.sel?.key === "perfil" ? cliShare.value : k.clientesAtivos)} hint={cliShare && viz.sel?.key === "perfil" ? shareOf(cliShare.value, cliShare.total) : null} active={viz.sel?.key === "perfil"} />
          <KpiCard label="Clientes recorrentes" value={compact(recShare ? recShare.value : k.clientesRecorrentes)} hint={recShare ? shareOf(recShare.value, recShare.total) : null} active={viz.isSelected("name", "Recorrentes")} onClick={() => viz.toggle("name", "Recorrentes")} />
          <KpiCard label="Novos clientes" value={compact(k.novosClientes)} />
          <KpiCard label="Ticket médio" value={brl(k.ticketMedio)} />
          <KpiCard label="Litros consumidos" value={liters(litShare ? litShare.value : k.litros)} hint={litShare ? shareOf(litShare.value, litShare.total) : null} active={Boolean(litShare)} />
          <KpiCard label="Faturamento" value={brl(fatShare ? fatShare.value : k.faturamento)} hint={fatShare ? shareOf(fatShare.value, fatShare.total) : null} active={Boolean(fatShare)} />
        </div>

        <div className="charts-grid">
          <ChartCard className="fluid" title="Clientes por perfil" hint="Participação no total de clientes" live={viz.sel?.key === "perfil"} isEmpty={!c.porPerfil?.length}>
            <MixBreakdown
              data={c.porPerfil}
              categoryKey="perfil"
              valueKey="total"
              viz={viz}
              formatValue={(v) => compact(v)}
            />
          </ChartCard>

          <ChartCard className="fluid" title="Recorrência" hint="Quem voltou a abastecer no período" live={viz.sel?.key === "name"} isEmpty={!c.recorrentes?.length}>
            <MixBreakdown
              data={c.recorrentes}
              categoryKey="name"
              valueKey="value"
              viz={viz}
              formatValue={(v) => compact(v)}
              colorFor={(row) => (row.name === "Recorrentes" ? "#16A34A" : "#64748B")}
            />
          </ChartCard>

          <ChartCard className="span-2" title="Top 10 clientes" hint="Clique um cliente para ver a participação" live={viz.sel?.key === "nome" || viz.sel?.key === "perfil"} isEmpty={!c.topClientes?.length}>
            <InteractiveBarChart
              data={c.topClientes}
              categoryKey="nome"
              valueKey="faturamento"
              color="#2563EB"
              viz={viz}
              layout="vertical"
              formatValue={(v) => brl(v)}
              name="Faturamento"
            />
          </ChartCard>

          <ChartCard title="Faturamento por combustível" hint="Clique para filtrar litros e o mix" live={viz.sel?.key === "combustivel"} isEmpty={!c.faturamentoCombustivel?.length}>
            <InteractiveBarChart
              data={c.faturamentoCombustivel}
              categoryKey="combustivel"
              valueKey="faturamento"
              color="#0EA5E9"
              viz={viz}
              formatValue={(v) => brl(v)}
              name="Faturamento"
            />
          </ChartCard>

          <ChartCard title="Litros por combustível" live={viz.sel?.key === "combustivel"} isEmpty={!c.litrosCombustivel?.length}>
            <InteractiveBarChart
              data={c.litrosCombustivel}
              categoryKey="combustivel"
              valueKey="litros"
              color="#16A34A"
              viz={viz}
              formatValue={(v) => `${Number(v).toLocaleString("pt-BR")} L`}
              name="Litros"
            />
          </ChartCard>

          <ChartCard className="span-2 fluid" title="Forma de pagamento" hint="Participação nos abastecimentos" live={viz.sel?.key === "pagamento"} isEmpty={!pagamento.length}>
            <MixBreakdown
              data={pagamento}
              categoryKey="pagamento"
              valueKey="value"
              viz={viz}
              formatValue={(v) => compact(v)}
            />
          </ChartCard>
        </div>

        <section className="table-card" style={{ marginTop: 14 }}>
          <header><h3>Desempenho por perfil</h3></header>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Perfil</th>
                  <th>Clientes</th>
                  <th>Abastecimentos</th>
                  <th>Litros</th>
                  <th>Faturamento</th>
                  <th>Ticket médio</th>
                </tr>
              </thead>
              <tbody>
                {!tabela.length && (
                  <tr><td colSpan={6}>Nenhum dado encontrado para os filtros selecionados.</td></tr>
                )}
                {tabela.map((row) => (
                  <tr
                    key={row.perfil}
                    className={`row-hot-able ${viz.isSelected("perfil", row.perfil) ? "row-hot" : ""}`}
                    onClick={() => viz.toggle("perfil", row.perfil)}
                  >
                    <td>{row.perfil}</td>
                    <td>{compact(row.clientes)}</td>
                    <td>{compact(row.abastecimentos)}</td>
                    <td>{liters(row.litros)}</td>
                    <td>{brl(row.faturamento)}</td>
                    <td>{brl(row.ticket_medio)}</td>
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
