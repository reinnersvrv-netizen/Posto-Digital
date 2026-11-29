import { useEffect, useState } from "react";
import Header from "../components/Header";
import ConfirmDialog from "../components/ConfirmDialog";
import { deleteCadastro, fetchUsuarios, gerarSenhaProvisoria, saveCadastro, updateCadastro } from "../api";
import { NIVEL_LABEL } from "../roles";

function isMasterNivel(nivel) {
  return nivel === "master" || nivel === "admin";
}

function formatCpf(value) {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

const empty = {
  nome: "",
  cpf: "",
  usuario: "",
  senha: "",
  nivel: "basico",
  ativo: "1"
};

export default function Usuarios({ onMenu }) {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [pendingReset, setPendingReset] = useState(null);
  const [senhaGerada, setSenhaGerada] = useState(null);
  const [showSenhaModal, setShowSenhaModal] = useState(false);
  const [copied, setCopied] = useState(false);

  async function load() {
    const payload = await fetchUsuarios();
    setRows(payload.data || []);
  }

  useEffect(() => {
    load().catch((err) => setFeedback({ type: "error", text: err.message }));
  }, []);

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function reset() {
    setForm(empty);
    setEditing(null);
  }

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const payload = {
      nome: form.nome,
      cpf: form.cpf,
      usuario: form.usuario,
      nivel: form.nivel,
      ativo: form.ativo,
      senha: form.senha
    };
    try {
      if (editing) {
        if (!payload.senha) delete payload.senha;
        await updateCadastro("usuarios", editing, payload);
        setFeedback({ type: "ok", text: `Usuário ${payload.usuario} atualizado.` });
      } else {
        const result = await saveCadastro("usuarios", payload);
        setFeedback({ type: "ok", text: `Usuário salvo (ID ${result.data?.id}).` });
      }
      reset();
      await load();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  }

  function remove(row) {
    if (isMasterNivel(row.nivel)) {
      setFeedback({ type: "error", text: "Não é possível excluir um usuário master." });
      return;
    }
    setPendingDelete(row);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    const row = pendingDelete;
    setPendingDelete(null);
    setSaving(true);
    setFeedback(null);
    try {
      await deleteCadastro("usuarios", row.id);
      setFeedback({ type: "ok", text: `Usuário ${row.usuario} excluído.` });
      if (String(editing) === String(row.id)) reset();
      await load();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function confirmReset() {
    if (!pendingReset) return;
    const row = pendingReset;
    setPendingReset(null);
    setSaving(true);
    setFeedback(null);
    setSenhaGerada(null);
    setCopied(false);
    setShowSenhaModal(false);
    try {
      const result = await gerarSenhaProvisoria(row.id);
      const data = result.data || result;
      setSenhaGerada(data);
      setShowSenhaModal(true);
      setFeedback({ type: "ok", text: `Senha provisória gerada para ${data.usuario || row.usuario}. Anote a senha exibida.` });
      await load();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  }

  function startEdit(row) {
    setEditing(row.id);
    setForm({
      nome: row.nome,
      cpf: formatCpf(row.cpf),
      usuario: row.usuario,
      senha: "",
      nivel: row.nivel,
      ativo: Number(row.ativo) ? "1" : "0"
    });
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const editingRow = rows.find((row) => String(row.id) === String(editing));
  const editingIsMaster = isMasterNivel(editingRow?.nivel);

  return (
    <>
      <Header
        title="Usuários"
        subtitle="Cadastre logins e defina o nível de acesso: master, intermediário ou básico."
        onMenu={onMenu}
        hideFilters
      />
      <div className="page">
        {feedback && <div className={`form-feedback ${feedback.type}`}>{feedback.text}</div>}
        {senhaGerada && (
          <div className="form-feedback ok senha-provisoria-box">
            Senha provisória de <strong>{senhaGerada.usuario}</strong>:
            {" "}
            <code>{senhaGerada.senha}</code>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => {
                navigator.clipboard?.writeText(senhaGerada.senha);
                setCopied(true);
              }}
            >
              {copied ? "Copiada" : "Copiar"}
            </button>
            <span>Anote agora. Ela não será mostrada de novo.</span>
          </div>
        )}

        <form className="form-card" onSubmit={submit}>
          <h3>{editing ? `Editar usuário #${editing}` : "Novo usuário"}</h3>
          <p className="form-hint">
            Master e intermediário acessam tudo. Básico vê os dashboards e pode cadastrar, sem editar ou excluir.
            Usuários master não podem ser excluídos.
            Se o usuário esquecer a senha, gere uma provisória — ele será obrigado a trocá-la no próximo login.
            {editing ? " Deixe a senha em branco para manter a atual." : ""}
          </p>
          <div className="form-grid">
            <div className="field span-2">
              <label htmlFor="usr-nome">Nome</label>
              <input id="usr-nome" required value={form.nome} onChange={(e) => setField("nome", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="usr-cpf">CPF</label>
              <input
                id="usr-cpf"
                required
                inputMode="numeric"
                autoComplete="off"
                placeholder="000.000.000-00"
                value={form.cpf}
                onChange={(e) => setField("cpf", formatCpf(e.target.value))}
              />
            </div>
            <div className="field">
              <label htmlFor="usr-login">Usuário (login)</label>
              <input
                id="usr-login"
                required
                autoComplete="off"
                value={form.usuario}
                onChange={(e) => setField("usuario", e.target.value.toLowerCase())}
              />
            </div>
            <div className="field">
              <label htmlFor="usr-senha">Senha</label>
              <input
                id="usr-senha"
                type="password"
                autoComplete="new-password"
                required={!editing}
                minLength={editing ? undefined : 4}
                value={form.senha}
                onChange={(e) => setField("senha", e.target.value)}
                placeholder={editing ? "Manter senha atual" : ""}
              />
            </div>
            <div className="field">
              <label htmlFor="usr-nivel">Nível</label>
              <select
                id="usr-nivel"
                value={form.nivel}
                onChange={(e) => setField("nivel", e.target.value)}
                disabled={editingIsMaster}
              >
                <option value="master">Master — tudo</option>
                <option value="intermediario">Intermediário — tudo</option>
                <option value="basico">Básico — dashboards e cadastro, sem editar/excluir</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="usr-ativo">Situação</label>
              <select id="usr-ativo" value={form.ativo} onChange={(e) => setField("ativo", e.target.value)}>
                <option value="1">Ativo</option>
                <option value="0">Inativo</option>
              </select>
            </div>
          </div>
          <div className="form-actions">
            <button className="btn primary" type="submit" disabled={saving}>
              {saving ? "Salvando..." : editing ? "Salvar alterações" : "Salvar usuário"}
            </button>
            {editing ? (
              <>
                <button className="btn ghost" type="button" disabled={saving} onClick={reset}>Novo cadastro</button>
                {!editingIsMaster && (
                  <button className="btn danger" type="button" disabled={saving} onClick={() => remove(editingRow)}>Excluir</button>
                )}
              </>
            ) : null}
          </div>
        </form>

        <section className="table-card cadastro-list">
          <header>
            <h3>Usuários do sistema</h3>
          </header>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nome</th>
                  <th>CPF</th>
                  <th>Login</th>
                  <th>Nível</th>
                  <th>Situação</th>
                  <th>Senha</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {!rows.length ? (
                  <tr><td colSpan={8}>Nenhum usuário encontrado.</td></tr>
                ) : rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.id}</td>
                    <td>{row.nome}</td>
                    <td>{row.cpf ? formatCpf(row.cpf) : "—"}</td>
                    <td>{row.usuario}</td>
                    <td>{NIVEL_LABEL[row.nivel] || row.nivel}</td>
                    <td>{Number(row.ativo) ? "Ativo" : "Inativo"}</td>
                    <td>{Number(row.senha_provisoria) ? "Provisória" : "Definitiva"}</td>
                    <td>
                      <div className="row-actions">
                        <button type="button" className="btn ghost sm" disabled={saving} onClick={() => startEdit(row)}>Editar</button>
                        <button type="button" className="btn ghost sm" disabled={saving} onClick={() => setPendingReset(row)}>Provisória</button>
                        {!isMasterNivel(row.nivel) && (
                          <button type="button" className="btn danger sm" disabled={saving} onClick={() => remove(row)}>Excluir</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Excluir usuário"
        message={pendingDelete ? `Excluir o usuário ${pendingDelete.usuario}? Esta ação não pode ser desfeita.` : ""}
        confirmLabel="Excluir"
        danger
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
      <ConfirmDialog
        open={Boolean(pendingReset)}
        title="Gerar senha provisória"
        message={pendingReset ? `Gerar uma senha provisória para ${pendingReset.usuario}? A senha atual deixa de valer e ele deverá trocá-la no próximo login.` : ""}
        confirmLabel="Gerar senha"
        onCancel={() => setPendingReset(null)}
        onConfirm={confirmReset}
      />
      {showSenhaModal && senhaGerada?.senha ? (
        <div className="modal-backdrop" role="presentation">
          <div
            className="modal-card senha-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="senha-gerada-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 id="senha-gerada-title">Senha provisória gerada</h3>
            <p>
              Entregue esta senha para <strong>{senhaGerada.nome || senhaGerada.usuario}</strong> ({senhaGerada.usuario}).
              No próximo login ele deverá trocá-la.
            </p>
            <div className="senha-modal-value">{senhaGerada.senha}</div>
            <div className="form-actions">
              <button
                className="btn ghost"
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(senhaGerada.senha);
                  setCopied(true);
                }}
              >
                {copied ? "Senha copiada" : "Copiar senha"}
              </button>
              <button className="btn primary" type="button" onClick={() => setShowSenhaModal(false)}>
                Entendi
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
