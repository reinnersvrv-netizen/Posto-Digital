import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import Header from "../components/Header";
import ConfirmDialog from "../components/ConfirmDialog";
import { deleteCadastro, fetchCadastroOpcoes, saveCadastro, updateCadastro } from "../api";
import { brl, dateTimeLabel, dayLabel } from "../format";
import { useAuth } from "../auth";
import { can } from "../roles";

const TABS = [
  { id: "cliente", label: "Cliente" },
  { id: "veiculo", label: "Veículo" },
  { id: "abastecimento", label: "Abastecimento" },
  { id: "receita", label: "Receita" },
  { id: "despesa", label: "Despesa" },
  { id: "ocorrencia", label: "Ocorrência" },
  { id: "estoque", label: "Estoque" }
];

const RESOURCE = {
  cliente: "clientes",
  veiculo: "veiculos",
  abastecimento: "abastecimentos",
  receita: "receitas",
  despesa: "despesas",
  ocorrencia: "ocorrencias",
  estoque: "estoque"
};

const CATEGORIAS_RECEITA = ["Conveniência", "Serviços", "Aluguel de espaço", "Lavagem", "Outros"];
const CATEGORIAS_DESPESA = [
  "Compra de combustível",
  "Folha de pagamento",
  "Energia",
  "Aluguel",
  "Manutenção",
  "Impostos",
  "Logística",
  "Outros"
];

function nowDate() {
  return new Date().toISOString().slice(0, 10);
}

function nowDateTime() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function blankForms() {
  return {
    cliente: { nome: "", perfil: "Pessoa Física", telefone: "", data_cadastro: nowDate() },
    veiculo: { cliente_id: "", placa: "", modelo: "", tipo: "Hatch" },
    abastecimento: {
      cliente_id: "",
      veiculo_id: "",
      bomba_id: "",
      combustivel_id: "",
      funcionario_id: "",
      litros: "",
      forma_pagamento: "PIX",
      status: "Concluído",
      data_hora: nowDateTime(),
      tempo_fila: "4",
      tempo_atendimento: "6"
    },
    ocorrencia: {
      tipo: "Incidente operacional",
      local: "Pista 1",
      gravidade: "Baixa",
      descricao: "",
      data_hora: nowDateTime(),
      tempo_resposta: "10",
      status: "Aberta"
    },
    estoque: {
      combustivel_id: "",
      fornecedor_id: "",
      data_movimento: nowDate(),
      tipo: "Entrada",
      quantidade: "",
      observacao: ""
    },
    receita: {
      descricao: "",
      categoria: "Conveniência",
      valor: "",
      data_movimento: nowDate(),
      observacao: ""
    },
    despesa: {
      descricao: "",
      categoria: "Compra de combustível",
      valor: "",
      data_movimento: nowDate(),
      observacao: ""
    }
  };
}

function RecordTable({ title, hint, columns, rows, busy, onEdit, onDelete, searchable = false, searchPlaceholder = "Buscar..." }) {
  const { user } = useAuth();
  const canMutate = can(user, "editar");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return rows;
    const digits = term.replace(/\D/g, "");
    return rows.filter((row) => columns.some((col) => {
      const raw = col.render ? String(col.render(row) ?? "") : String(row[col.key] ?? "");
      const text = raw.toLowerCase();
      if (text.includes(term)) return true;
      if (String(row.id) === term || String(row.id).includes(term)) return true;
      if (digits && String(row[col.key] ?? "").replace(/\D/g, "").includes(digits)) return true;
      return false;
    }));
  }, [rows, columns, query]);

  return (
    <section className="table-card cadastro-list">
      <header>
        <h3>{title}</h3>
        <div className="table-toolbar">
          {hint ? <span>{hint}</span> : null}
          {searchable ? (
            <label className="table-search">
              <Search size={16} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
              />
            </label>
          ) : null}
        </div>
      </header>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key}>{col.label}</th>
              ))}
              {canMutate ? <th>Ações</th> : null}
            </tr>
          </thead>
          <tbody>
            {!filtered.length ? (
              <tr>
                <td colSpan={columns.length + (canMutate ? 1 : 0)}>
                  {query.trim() ? "Nenhum registro encontrado para esta busca." : "Nenhum registro encontrado."}
                </td>
              </tr>
            ) : filtered.map((row) => (
              <tr key={row.id}>
                {columns.map((col) => (
                  <td key={col.key}>{col.render ? col.render(row) : (row[col.key] ?? "—")}</td>
                ))}
                {canMutate ? (
                  <td>
                    <div className="row-actions">
                      <button type="button" className="btn ghost sm" disabled={busy} onClick={() => onEdit(row)}>Editar</button>
                      <button type="button" className="btn danger sm" disabled={busy} onClick={() => onDelete(row)}>Excluir</button>
                    </div>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function FormActions({ saving, editing, onCancel, onDelete, saveLabel }) {
  const { user } = useAuth();
  const canMutate = can(user, "editar");
  return (
    <div className="form-actions">
      <button className="btn primary" type="submit" disabled={saving}>
        {saving ? "Salvando..." : editing && canMutate ? "Salvar alterações" : saveLabel}
      </button>
      {editing && canMutate ? (
        <>
          <button className="btn ghost" type="button" disabled={saving} onClick={onCancel}>Novo cadastro</button>
          <button className="btn danger" type="button" disabled={saving} onClick={onDelete}>Excluir</button>
        </>
      ) : null}
    </div>
  );
}

export default function Cadastro({ onMenu }) {
  const { user } = useAuth();
  const canMutate = can(user, "editar");
  const [tab, setTab] = useState("cliente");
  const [opcoes, setOpcoes] = useState({
    clientes: [],
    veiculos: [],
    funcionarios: [],
    combustiveis: [],
    bombas: [],
    fornecedores: [],
    abastecimentos: [],
    ocorrencias: [],
    estoque: [],
    receitas: [],
    despesas: [],
    categoriasReceita: CATEGORIAS_RECEITA,
    categoriasDespesa: CATEGORIAS_DESPESA
  });
  const [form, setForm] = useState(blankForms);
  const [editing, setEditing] = useState({
    cliente: null,
    veiculo: null,
    abastecimento: null,
    receita: null,
    despesa: null,
    ocorrencia: null,
    estoque: null
  });
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  async function loadOpcoes() {
    const data = await fetchCadastroOpcoes();
    setOpcoes(data.data || data);
  }

  useEffect(() => {
    loadOpcoes().catch((err) => setFeedback({ type: "error", text: err.message }));
  }, []);

  const clientesPorNome = useMemo(
    () => [...(opcoes.clientes || [])].sort((a, b) => String(a.nome).localeCompare(b.nome, "pt-BR", { sensitivity: "base" })),
    [opcoes.clientes]
  );

  const veiculosDoCliente = useMemo(
    () => (opcoes.veiculos || []).filter((v) => String(v.cliente_id) === String(form.abastecimento.cliente_id)),
    [opcoes.veiculos, form.abastecimento.cliente_id]
  );

  const combustivelSel = (opcoes.combustiveis || []).find(
    (c) => String(c.id) === String(form.abastecimento.combustivel_id)
  );
  const previsao = combustivelSel && form.abastecimento.litros
    ? Number(form.abastecimento.litros) * Number(combustivelSel.preco_litro)
    : 0;

  function setField(section, key, value) {
    setForm((prev) => ({
      ...prev,
      [section]: { ...prev[section], [key]: value }
    }));
  }

  function resetSection(section) {
    setForm((prev) => ({ ...prev, [section]: blankForms()[section] }));
    setEditing((prev) => ({ ...prev, [section]: null }));
  }

  function startEdit(section, values) {
    if (!canMutate) return;
    setForm((prev) => ({ ...prev, [section]: { ...prev[section], ...values } }));
    setEditing((prev) => ({ ...prev, [section]: values.id }));
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(section, payload) {
    if (editing[section] && !canMutate) {
      setFeedback({ type: "error", text: "Seu perfil básico pode cadastrar, mas não editar registros." });
      return;
    }
    setSaving(true);
    setFeedback(null);
    const resource = RESOURCE[section];
    const editId = editing[section];
    try {
      if (editId) {
        await updateCadastro(resource, editId, payload);
        setFeedback({ type: "ok", text: `Registro ${editId} atualizado. Os dashboards passam a usar este dado.` });
      } else {
        const result = await saveCadastro(resource, payload);
        setFeedback({ type: "ok", text: `Registro salvo no banco (ID ${result.data?.id}). Os dashboards passam a usar este dado.` });
      }
      resetSection(section);
      await loadOpcoes();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  }

  function remove(section, id, label) {
    if (!canMutate || !id) return;
    setPendingDelete({ section, id, label });
  }

  async function confirmDelete() {
    if (!canMutate || !pendingDelete) return;
    const { section, id } = pendingDelete;
    setPendingDelete(null);
    setSaving(true);
    setFeedback(null);
    try {
      await deleteCadastro(RESOURCE[section], id);
      setFeedback({ type: "ok", text: `Registro ${id} excluído.` });
      if (String(editing[section]) === String(id)) resetSection(section);
      await loadOpcoes();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Header
        title="Cadastro"
        subtitle={
          canMutate
            ? "Salve, edite ou exclua registros. Os dados vão para o MySQL."
            : "Seu perfil básico pode cadastrar novos registros. Edição e exclusão ficam restritas a master e intermediário."
        }
        onMenu={onMenu}
        hideFilters
      />
      <div className="page">
        {!canMutate && (
          <p className="form-hint">Você pode incluir cadastros. Não é possível editar ou excluir dados existentes.</p>
        )}
        <div className="tabs">
          {TABS.map((item) => (
            <button
              key={item.id}
              className={`tab ${tab === item.id ? "active" : ""}`}
              type="button"
              onClick={() => { setTab(item.id); setFeedback(null); }}
            >
              {item.label}
            </button>
          ))}
        </div>

        {feedback && (
          <div className={`form-feedback ${feedback.type}`}>{feedback.text}</div>
        )}

        {tab === "cliente" && (
          <>
            <form className="form-card" onSubmit={(e) => {
              e.preventDefault();
              submit("cliente", form.cliente);
            }}>
              <h3>{editing.cliente ? `Editar cliente #${editing.cliente}` : "Novo cliente"}</h3>
              <div className="form-grid">
                <div className="field span-2">
                  <label htmlFor="cli-nome">Nome</label>
                  <input id="cli-nome" required value={form.cliente.nome} onChange={(e) => setField("cliente", "nome", e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="cli-perfil">Perfil</label>
                  <select id="cli-perfil" value={form.cliente.perfil} onChange={(e) => setField("cliente", "perfil", e.target.value)}>
                    <option>Pessoa Física</option>
                    <option>Frota/Empresa</option>
                    <option>Outros</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="cli-tel">Telefone</label>
                  <input id="cli-tel" required value={form.cliente.telefone} onChange={(e) => setField("cliente", "telefone", e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="cli-data">Data de cadastro</label>
                  <input id="cli-data" type="date" value={form.cliente.data_cadastro} onChange={(e) => setField("cliente", "data_cadastro", e.target.value)} />
                </div>
              </div>
              <FormActions
                saving={saving}
                editing={editing.cliente}
                saveLabel="Salvar cliente"
                onCancel={() => resetSection("cliente")}
                onDelete={() => remove("cliente", editing.cliente, "este cliente")}
              />
            </form>
            <RecordTable
              title="Clientes cadastrados"
              searchable
              searchPlaceholder="Buscar por ID, nome, perfil ou telefone"
              columns={[
                { key: "id", label: "ID" },
                { key: "nome", label: "Nome" },
                { key: "perfil", label: "Perfil" },
                { key: "telefone", label: "Telefone" },
                { key: "data_cadastro", label: "Cadastro", render: (row) => dayLabel(row.data_cadastro) }
              ]}
              rows={opcoes.clientes || []}
              busy={saving}
              onEdit={(row) => startEdit("cliente", {
                id: row.id,
                nome: row.nome,
                perfil: row.perfil,
                telefone: row.telefone || "",
                data_cadastro: row.data_cadastro || nowDate()
              })}
              onDelete={(row) => remove("cliente", row.id, `o cliente ${row.nome}`)}
            />
          </>
        )}

        {tab === "veiculo" && (
          <>
            <form className="form-card" onSubmit={(e) => {
              e.preventDefault();
              submit("veiculo", form.veiculo);
            }}>
              <h3>{editing.veiculo ? `Editar veículo #${editing.veiculo}` : "Novo veículo"}</h3>
              <div className="form-grid">
                <div className="field span-2">
                  <label htmlFor="vei-cli">Cliente</label>
                  <select id="vei-cli" required value={form.veiculo.cliente_id} onChange={(e) => setField("veiculo", "cliente_id", e.target.value)}>
                    <option value="">Selecione</option>
                    {clientesPorNome.map((c) => (
                      <option key={c.id} value={c.id}>{c.nome}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="vei-placa">Placa</label>
                  <input id="vei-placa" required maxLength={8} value={form.veiculo.placa} onChange={(e) => setField("veiculo", "placa", e.target.value.toUpperCase())} />
                </div>
                <div className="field">
                  <label htmlFor="vei-modelo">Modelo</label>
                  <input id="vei-modelo" required value={form.veiculo.modelo} onChange={(e) => setField("veiculo", "modelo", e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="vei-tipo">Tipo</label>
                  <select id="vei-tipo" value={form.veiculo.tipo} onChange={(e) => setField("veiculo", "tipo", e.target.value)}>
                    {["Hatch", "Sedan", "SUV", "Pickup", "Van", "Caminhão", "Moto", "Outros"].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>
              <FormActions
                saving={saving}
                editing={editing.veiculo}
                saveLabel="Salvar veículo"
                onCancel={() => resetSection("veiculo")}
                onDelete={() => remove("veiculo", editing.veiculo, "este veículo")}
              />
            </form>
            <RecordTable
              title="Veículos cadastrados"
              columns={[
                { key: "id", label: "ID" },
                { key: "placa", label: "Placa" },
                { key: "modelo", label: "Modelo" },
                { key: "tipo", label: "Tipo" },
                { key: "cliente_nome", label: "Cliente" }
              ]}
              rows={opcoes.veiculos || []}
              busy={saving}
              onEdit={(row) => startEdit("veiculo", {
                id: row.id,
                cliente_id: String(row.cliente_id),
                placa: row.placa,
                modelo: row.modelo,
                tipo: row.tipo
              })}
              onDelete={(row) => remove("veiculo", row.id, `o veículo ${row.placa}`)}
            />
          </>
        )}

        {tab === "abastecimento" && (
          <>
            <form className="form-card" onSubmit={(e) => {
              e.preventDefault();
              submit("abastecimento", form.abastecimento);
            }}>
              <h3>{editing.abastecimento ? `Editar abastecimento #${editing.abastecimento}` : "Novo abastecimento"}</h3>
              <p className="form-hint">O valor total é calculado no servidor: litros × preço do combustível. Também gera o atendimento.</p>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="ab-cli">Cliente</label>
                  <select id="ab-cli" required value={form.abastecimento.cliente_id} onChange={(e) => {
                    const clienteId = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      abastecimento: { ...prev.abastecimento, cliente_id: clienteId, veiculo_id: "" }
                    }));
                  }}>
                    <option value="">Selecione</option>
                    {clientesPorNome.map((c) => (
                      <option key={c.id} value={c.id}>{c.nome}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="ab-vei">Veículo</label>
                  <select id="ab-vei" required value={form.abastecimento.veiculo_id} onChange={(e) => setField("abastecimento", "veiculo_id", e.target.value)}>
                    <option value="">Selecione</option>
                    {veiculosDoCliente.map((v) => (
                      <option key={v.id} value={v.id}>{v.placa} · {v.modelo}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="ab-comb">Combustível</label>
                  <select id="ab-comb" required value={form.abastecimento.combustivel_id} onChange={(e) => setField("abastecimento", "combustivel_id", e.target.value)}>
                    <option value="">Selecione</option>
                    {(opcoes.combustiveis || []).map((c) => (
                      <option key={c.id} value={c.id}>{c.nome} ({brl(c.preco_litro)})</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="ab-litros">Litros</label>
                  <input id="ab-litros" type="number" min="0.01" step="0.01" required value={form.abastecimento.litros} onChange={(e) => setField("abastecimento", "litros", e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="ab-bomba">Bomba</label>
                  <select id="ab-bomba" required value={form.abastecimento.bomba_id} onChange={(e) => setField("abastecimento", "bomba_id", e.target.value)}>
                    <option value="">Selecione</option>
                    {(opcoes.bombas || []).map((b) => (
                      <option key={b.id} value={b.id}>{b.numero} ({b.status})</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="ab-func">Funcionário</label>
                  <select id="ab-func" required value={form.abastecimento.funcionario_id} onChange={(e) => setField("abastecimento", "funcionario_id", e.target.value)}>
                    <option value="">Selecione</option>
                    {(opcoes.funcionarios || []).map((f) => (
                      <option key={f.id} value={f.id}>{f.nome}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="ab-pag">Pagamento</label>
                  <select id="ab-pag" value={form.abastecimento.forma_pagamento} onChange={(e) => setField("abastecimento", "forma_pagamento", e.target.value)}>
                    <option>Cartão Crédito</option>
                    <option>Cartão Débito</option>
                    <option>PIX</option>
                    <option>Dinheiro</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="ab-status">Status</label>
                  <select id="ab-status" value={form.abastecimento.status} onChange={(e) => setField("abastecimento", "status", e.target.value)}>
                    <option>Concluído</option>
                    <option>Pendente</option>
                    <option>Cancelado</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="ab-data">Data e hora</label>
                  <input id="ab-data" type="datetime-local" required value={form.abastecimento.data_hora} onChange={(e) => setField("abastecimento", "data_hora", e.target.value)} />
                </div>
                <div className="field">
                  <label>Valor total</label>
                  <input value={previsao ? brl(previsao) : "—"} readOnly />
                </div>
              </div>
              <FormActions
                saving={saving}
                editing={editing.abastecimento}
                saveLabel="Salvar abastecimento"
                onCancel={() => resetSection("abastecimento")}
                onDelete={() => remove("abastecimento", editing.abastecimento, "este abastecimento")}
              />
            </form>
            <RecordTable
              title="Últimos abastecimentos"
              hint="80 mais recentes"
              columns={[
                { key: "id", label: "ID" },
                { key: "data_hora", label: "Data", render: (row) => dateTimeLabel(row.data_hora) },
                { key: "cliente_nome", label: "Cliente" },
                { key: "placa", label: "Placa" },
                { key: "combustivel", label: "Combustível" },
                { key: "litros", label: "Litros", render: (row) => Number(row.litros).toLocaleString("pt-BR") },
                { key: "valor_total", label: "Valor", render: (row) => brl(row.valor_total) },
                { key: "status", label: "Status" }
              ]}
              rows={opcoes.abastecimentos || []}
              busy={saving}
              onEdit={(row) => startEdit("abastecimento", {
                id: row.id,
                cliente_id: String(row.cliente_id),
                veiculo_id: String(row.veiculo_id),
                bomba_id: String(row.bomba_id),
                combustivel_id: String(row.combustivel_id),
                funcionario_id: String(row.funcionario_id),
                litros: String(row.litros ?? ""),
                forma_pagamento: row.forma_pagamento,
                status: row.status,
                data_hora: row.data_hora || nowDateTime(),
                tempo_fila: String(row.tempo_fila ?? "4"),
                tempo_atendimento: String(row.tempo_atendimento ?? "6")
              })}
              onDelete={(row) => remove("abastecimento", row.id, `o abastecimento #${row.id}`)}
            />
          </>
        )}

        {tab === "receita" && (
          <>
            <form className="form-card" onSubmit={(e) => {
              e.preventDefault();
              submit("receita", { ...form.receita, tipo: "Receita" });
            }}>
              <h3>{editing.receita ? `Editar receita #${editing.receita}` : "Nova receita"}</h3>
              <p className="form-hint">Receitas extras (conveniência, serviços, aluguel). As vendas de combustível entram sozinhas no faturamento.</p>
              <div className="form-grid">
                <div className="field span-2">
                  <label htmlFor="rec-desc">Descrição</label>
                  <input id="rec-desc" required value={form.receita.descricao} onChange={(e) => setField("receita", "descricao", e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="rec-cat">Categoria</label>
                  <select id="rec-cat" value={form.receita.categoria} onChange={(e) => setField("receita", "categoria", e.target.value)}>
                    {(opcoes.categoriasReceita || CATEGORIAS_RECEITA).map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="rec-valor">Valor (R$)</label>
                  <input id="rec-valor" type="number" min="0.01" step="0.01" required value={form.receita.valor} onChange={(e) => setField("receita", "valor", e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="rec-data">Data</label>
                  <input id="rec-data" type="date" value={form.receita.data_movimento} onChange={(e) => setField("receita", "data_movimento", e.target.value)} />
                </div>
                <div className="field span-2">
                  <label htmlFor="rec-obs">Observação</label>
                  <input id="rec-obs" value={form.receita.observacao} onChange={(e) => setField("receita", "observacao", e.target.value)} />
                </div>
              </div>
              <FormActions
                saving={saving}
                editing={editing.receita}
                saveLabel="Salvar receita"
                onCancel={() => resetSection("receita")}
                onDelete={() => remove("receita", editing.receita, "esta receita")}
              />
            </form>
            <RecordTable
              title="Receitas lançadas"
              hint="80 mais recentes"
              searchable
              searchPlaceholder="Buscar receita"
              columns={[
                { key: "id", label: "ID" },
                { key: "data_movimento", label: "Data", render: (row) => dayLabel(row.data_movimento) },
                { key: "categoria", label: "Categoria" },
                { key: "descricao", label: "Descrição" },
                { key: "valor", label: "Valor", render: (row) => brl(row.valor) }
              ]}
              rows={opcoes.receitas || []}
              busy={saving}
              onEdit={(row) => startEdit("receita", {
                id: row.id,
                descricao: row.descricao || "",
                categoria: row.categoria,
                valor: String(row.valor ?? ""),
                data_movimento: row.data_movimento || nowDate(),
                observacao: row.observacao || ""
              })}
              onDelete={(row) => remove("receita", row.id, `a receita #${row.id}`)}
            />
          </>
        )}

        {tab === "despesa" && (
          <>
            <form className="form-card" onSubmit={(e) => {
              e.preventDefault();
              submit("despesa", { ...form.despesa, tipo: "Despesa" });
            }}>
              <h3>{editing.despesa ? `Editar despesa #${editing.despesa}` : "Nova despesa"}</h3>
              <p className="form-hint">Tudo que sai: combustível comprado, folha, energia, aluguel, manutenção, impostos.</p>
              <div className="form-grid">
                <div className="field span-2">
                  <label htmlFor="desp-desc">Descrição</label>
                  <input id="desp-desc" required value={form.despesa.descricao} onChange={(e) => setField("despesa", "descricao", e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="desp-cat">Categoria</label>
                  <select id="desp-cat" value={form.despesa.categoria} onChange={(e) => setField("despesa", "categoria", e.target.value)}>
                    {(opcoes.categoriasDespesa || CATEGORIAS_DESPESA).map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="desp-valor">Valor (R$)</label>
                  <input id="desp-valor" type="number" min="0.01" step="0.01" required value={form.despesa.valor} onChange={(e) => setField("despesa", "valor", e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="desp-data">Data</label>
                  <input id="desp-data" type="date" value={form.despesa.data_movimento} onChange={(e) => setField("despesa", "data_movimento", e.target.value)} />
                </div>
                <div className="field span-2">
                  <label htmlFor="desp-obs">Observação</label>
                  <input id="desp-obs" value={form.despesa.observacao} onChange={(e) => setField("despesa", "observacao", e.target.value)} />
                </div>
              </div>
              <FormActions
                saving={saving}
                editing={editing.despesa}
                saveLabel="Salvar despesa"
                onCancel={() => resetSection("despesa")}
                onDelete={() => remove("despesa", editing.despesa, "esta despesa")}
              />
            </form>
            <RecordTable
              title="Despesas lançadas"
              hint="80 mais recentes"
              searchable
              searchPlaceholder="Buscar despesa"
              columns={[
                { key: "id", label: "ID" },
                { key: "data_movimento", label: "Data", render: (row) => dayLabel(row.data_movimento) },
                { key: "categoria", label: "Categoria" },
                { key: "descricao", label: "Descrição" },
                { key: "valor", label: "Valor", render: (row) => brl(row.valor) }
              ]}
              rows={opcoes.despesas || []}
              busy={saving}
              onEdit={(row) => startEdit("despesa", {
                id: row.id,
                descricao: row.descricao || "",
                categoria: row.categoria,
                valor: String(row.valor ?? ""),
                data_movimento: row.data_movimento || nowDate(),
                observacao: row.observacao || ""
              })}
              onDelete={(row) => remove("despesa", row.id, `a despesa #${row.id}`)}
            />
          </>
        )}

        {tab === "ocorrencia" && (
          <>
            <form className="form-card" onSubmit={(e) => {
              e.preventDefault();
              submit("ocorrencia", form.ocorrencia);
            }}>
              <h3>{editing.ocorrencia ? `Editar ocorrência #${editing.ocorrencia}` : "Nova ocorrência"}</h3>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="oc-tipo">Tipo</label>
                  <input id="oc-tipo" required value={form.ocorrencia.tipo} onChange={(e) => setField("ocorrencia", "tipo", e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="oc-local">Local</label>
                  <input id="oc-local" required value={form.ocorrencia.local} onChange={(e) => setField("ocorrencia", "local", e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="oc-grav">Gravidade</label>
                  <select id="oc-grav" value={form.ocorrencia.gravidade} onChange={(e) => setField("ocorrencia", "gravidade", e.target.value)}>
                    <option>Baixa</option>
                    <option>Média</option>
                    <option>Alta</option>
                    <option>Crítica</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="oc-st">Status</label>
                  <select id="oc-st" value={form.ocorrencia.status} onChange={(e) => setField("ocorrencia", "status", e.target.value)}>
                    <option>Aberta</option>
                    <option>Em análise</option>
                    <option>Resolvida</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="oc-data">Data e hora</label>
                  <input id="oc-data" type="datetime-local" value={form.ocorrencia.data_hora} onChange={(e) => setField("ocorrencia", "data_hora", e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="oc-tempo">Tempo de resposta (min)</label>
                  <input id="oc-tempo" type="number" min="0" value={form.ocorrencia.tempo_resposta} onChange={(e) => setField("ocorrencia", "tempo_resposta", e.target.value)} />
                </div>
                <div className="field span-2">
                  <label htmlFor="oc-desc">Descrição</label>
                  <input id="oc-desc" required value={form.ocorrencia.descricao} onChange={(e) => setField("ocorrencia", "descricao", e.target.value)} />
                </div>
              </div>
              <FormActions
                saving={saving}
                editing={editing.ocorrencia}
                saveLabel="Salvar ocorrência"
                onCancel={() => resetSection("ocorrencia")}
                onDelete={() => remove("ocorrencia", editing.ocorrencia, "esta ocorrência")}
              />
            </form>
            <RecordTable
              title="Ocorrências registradas"
              hint="80 mais recentes"
              columns={[
                { key: "id", label: "ID" },
                { key: "data_hora", label: "Data", render: (row) => dateTimeLabel(row.data_hora) },
                { key: "tipo", label: "Tipo" },
                { key: "local", label: "Local" },
                { key: "gravidade", label: "Gravidade" },
                { key: "status", label: "Status" }
              ]}
              rows={opcoes.ocorrencias || []}
              busy={saving}
              onEdit={(row) => startEdit("ocorrencia", {
                id: row.id,
                tipo: row.tipo,
                local: row.local,
                gravidade: row.gravidade,
                descricao: row.descricao || "",
                data_hora: row.data_hora || nowDateTime(),
                tempo_resposta: String(row.tempo_resposta ?? "0"),
                status: row.status
              })}
              onDelete={(row) => remove("ocorrencia", row.id, `a ocorrência #${row.id}`)}
            />
          </>
        )}

        {tab === "estoque" && (
          <>
            <form className="form-card" onSubmit={(e) => {
              e.preventDefault();
              submit("estoque", form.estoque);
            }}>
              <h3>{editing.estoque ? `Editar movimento #${editing.estoque}` : "Movimento de estoque"}</h3>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="es-comb">Combustível</label>
                  <select id="es-comb" required value={form.estoque.combustivel_id} onChange={(e) => setField("estoque", "combustivel_id", e.target.value)}>
                    <option value="">Selecione</option>
                    {(opcoes.combustiveis || []).map((c) => (
                      <option key={c.id} value={c.id}>{c.nome}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="es-tipo">Tipo</label>
                  <select id="es-tipo" value={form.estoque.tipo} onChange={(e) => setField("estoque", "tipo", e.target.value)}>
                    <option>Entrada</option>
                    <option>Saída</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="es-forn">Fornecedor</label>
                  <select id="es-forn" value={form.estoque.fornecedor_id} onChange={(e) => setField("estoque", "fornecedor_id", e.target.value)} required={form.estoque.tipo === "Entrada"}>
                    <option value="">Selecione</option>
                    {(opcoes.fornecedores || []).map((f) => (
                      <option key={f.id} value={f.id}>{f.nome}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="es-qtd">Quantidade (L)</label>
                  <input id="es-qtd" type="number" min="0.01" step="0.01" required value={form.estoque.quantidade} onChange={(e) => setField("estoque", "quantidade", e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="es-data">Data</label>
                  <input id="es-data" type="date" value={form.estoque.data_movimento} onChange={(e) => setField("estoque", "data_movimento", e.target.value)} />
                </div>
                <div className="field span-2">
                  <label htmlFor="es-obs">Observação</label>
                  <input id="es-obs" value={form.estoque.observacao} onChange={(e) => setField("estoque", "observacao", e.target.value)} />
                </div>
              </div>
              <FormActions
                saving={saving}
                editing={editing.estoque}
                saveLabel="Salvar movimento"
                onCancel={() => resetSection("estoque")}
                onDelete={() => remove("estoque", editing.estoque, "este movimento de estoque")}
              />
            </form>
            <RecordTable
              title="Movimentos de estoque"
              hint="80 mais recentes"
              columns={[
                { key: "id", label: "ID" },
                { key: "data_movimento", label: "Data", render: (row) => dayLabel(row.data_movimento) },
                { key: "tipo", label: "Tipo" },
                { key: "combustivel", label: "Combustível" },
                { key: "quantidade", label: "Qtd (L)", render: (row) => Number(row.quantidade).toLocaleString("pt-BR") },
                { key: "fornecedor", label: "Fornecedor", render: (row) => row.fornecedor || "—" }
              ]}
              rows={opcoes.estoque || []}
              busy={saving}
              onEdit={(row) => startEdit("estoque", {
                id: row.id,
                combustivel_id: String(row.combustivel_id),
                fornecedor_id: row.fornecedor_id ? String(row.fornecedor_id) : "",
                data_movimento: row.data_movimento || nowDate(),
                tipo: row.tipo,
                quantidade: String(row.quantidade ?? ""),
                observacao: row.observacao || ""
              })}
              onDelete={(row) => remove("estoque", row.id, `o movimento #${row.id}`)}
            />
          </>
        )}
      </div>
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Excluir registro"
        message={pendingDelete ? `Excluir ${pendingDelete.label}? Esta ação não pode ser desfeita.` : ""}
        confirmLabel="Excluir"
        danger
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </>
  );
}
