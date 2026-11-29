export default function ErrorState({ message, onRetry }) {
  return (
    <div className="page">
      <div className="state">
        <h3>Não foi possível carregar os dados</h3>
        <p>{message || "Verifique a conexão com o servidor."}</p>
        {onRetry && (
          <button className="btn primary" style={{ marginTop: 16 }} onClick={onRetry}>
            Tentar novamente
          </button>
        )}
      </div>
    </div>
  );
}
