export default function EmptyState({ compact = false }) {
  return (
    <div className="state">
      {!compact && <h3>Sem dados</h3>}
      <p>Nenhum dado encontrado para os filtros selecionados.</p>
    </div>
  );
}
