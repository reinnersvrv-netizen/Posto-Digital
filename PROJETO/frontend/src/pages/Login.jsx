import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Fuel } from "lucide-react";
import { useAuth } from "../auth";
import { homePath } from "../roles";

export default function Login() {
  const { user, login, changePassword } = useAuth();
  const navigate = useNavigate();
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirma, setConfirma] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const precisaTrocar = Boolean(user?.trocarSenha);

  if (user && !precisaTrocar) return <Navigate to={homePath(user)} replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await login(usuario, senha);
      if (data.trocar_senha) {
        setSenha("");
        return;
      }
      navigate(homePath(data), { replace: true });
    } catch (err) {
      setError(err.message || "Usuário ou senha inválidos.");
    } finally {
      setLoading(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setError("");
    if (novaSenha.length < 4) {
      setError("A nova senha deve ter pelo menos 4 caracteres.");
      return;
    }
    if (novaSenha !== confirma) {
      setError("A confirmação não confere com a nova senha.");
      return;
    }
    setLoading(true);
    try {
      const data = await changePassword(novaSenha);
      navigate(homePath(data), { replace: true });
    } catch (err) {
      setError(err.message || "Não foi possível trocar a senha.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-screen">
      <form className="login-card" onSubmit={precisaTrocar ? handleChangePassword : handleSubmit}>
        <div className="login-brand">
          <div className="brand-mark">
            <Fuel size={28} strokeWidth={2.2} />
          </div>
          <div className="brand-text">
            <strong>POSTO</strong>
            <span>INTELIGENTE</span>
          </div>
        </div>
        {precisaTrocar ? (
          <>
            <h1>Trocar senha provisória</h1>
            <p>Olá, {user.nome || user.usuario}. Defina uma senha nova para entrar no sistema.</p>
            <div className="field">
              <label htmlFor="nova-senha">Nova senha</label>
              <input
                id="nova-senha"
                type="password"
                autoComplete="new-password"
                value={novaSenha}
                onChange={(e) => setNovaSenha(e.target.value)}
                required
                minLength={4}
              />
            </div>
            <div className="field">
              <label htmlFor="confirma-senha">Confirmar senha</label>
              <input
                id="confirma-senha"
                type="password"
                autoComplete="new-password"
                value={confirma}
                onChange={(e) => setConfirma(e.target.value)}
                required
                minLength={4}
              />
            </div>
          </>
        ) : (
          <>
            <h1>Acesso ao sistema</h1>
            <p>Entre com seu usuário e senha.</p>
            <div className="field">
              <label htmlFor="usuario">Usuário</label>
              <input
                id="usuario"
                autoComplete="username"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="senha">Senha</label>
              <input
                id="senha"
                type="password"
                autoComplete="current-password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                required
              />
            </div>
          </>
        )}
        {error && <div className="form-feedback error">{error}</div>}
        <button className="btn primary" type="submit" disabled={loading} style={{ width: "100%", height: 44 }}>
          {loading ? "Aguarde..." : precisaTrocar ? "Salvar nova senha" : "Entrar"}
        </button>
      </form>
    </div>
  );
}
