import { useEffect, useRef, useState } from "react";
import { Bell, Menu, RefreshCw, Download, X } from "lucide-react";
import { useFilters } from "../filters";
import { fetchDashboard, fetchMeta } from "../api";
import { useAuth } from "../auth";
import { can, NIVEL_LABEL } from "../roles";
import { liters } from "../format";

function initials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function Header({ title, subtitle, onMenu, onExport, hideFilters = false }) {
  const { user } = useAuth();
  const displayName = user?.nome || user?.usuario || "Usuário";
  const showOps = can(user, "dashboards");
  const { draft, setDraft, apply, clear, refresh, applied, selectSlicer } = useFilters();
  const activeChips = [
    applied.combustivel && { field: "combustivel", label: "Combustível", value: applied.combustivel },
    applied.bomba && { field: "bomba", label: "Bomba", value: applied.bomba },
    applied.perfil && { field: "perfil", label: "Perfil", value: applied.perfil }
  ].filter(Boolean);
  const [meta, setMeta] = useState({ combustiveis: [], bombas: [], perfis: [] });
  const [openNotif, setOpenNotif] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const [updating, setUpdating] = useState(false);
  const notifRef = useRef(null);

  useEffect(() => {
    if (!showOps) return;
    fetchMeta().then(setMeta).catch(() => {});
  }, [showOps]);

  useEffect(() => {
    if (!showOps) return;
    fetchDashboard("logistics", applied)
      .then((d) => setAlerts(d.alertas || []))
      .catch(() => setAlerts([]));
  }, [applied, showOps]);

  useEffect(() => {
    if (!openNotif) return undefined;
    function onPointer(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setOpenNotif(false);
      }
    }
    function onKey(event) {
      if (event.key === "Escape") setOpenNotif(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [openNotif]);

  async function handleRefresh() {
    setUpdating(true);
    refresh();
    setTimeout(() => setUpdating(false), 600);
  }

  function change(key, value) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <header className="header">
      <div className="header-top">
        <div className="header-lead">
          <button className="icon-btn menu-toggle" onClick={onMenu} aria-label="Abrir menu">
            <Menu size={18} />
          </button>
          <div className="header-titles">
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
        </div>
        <div className="header-actions">
          {updating && (
            <span className="updating-bar">
              <span className="spinner" /> Atualizando...
            </span>
          )}
          {!hideFilters && (
          <button className="btn" onClick={handleRefresh}>
            <RefreshCw size={16} />
            <span>Atualizar</span>
          </button>
          )}
          {onExport && (
            <button className="btn" onClick={onExport}>
              <Download size={16} />
              <span>Exportar</span>
            </button>
          )}
          {showOps && (
          <div className="notifications" ref={notifRef}>
            <button
              className={`icon-btn ${openNotif ? "active" : ""}`}
              onClick={() => setOpenNotif((v) => !v)}
              aria-label="Avisos"
              aria-expanded={openNotif}
            >
              <Bell size={18} />
              {alerts.length > 0 && <span className="badge-dot" />}
            </button>
            {openNotif && (
              <div className="notif-panel" role="dialog" aria-label="Avisos">
                <header>
                  <h3>Avisos</h3>
                  {alerts.length > 0 && <span className="notif-count">{alerts.length}</span>}
                  <button className="notif-close" type="button" onClick={() => setOpenNotif(false)} aria-label="Fechar avisos">
                    <X size={14} />
                  </button>
                </header>
                <div className="notif-list">
                  {alerts.length === 0 ? (
                    <p className="notif-empty">Nenhum alerta de estoque no momento.</p>
                  ) : alerts.map((a) => (
                    <div className={`notif-item alert-banner ${a.nivel}`} key={`${a.titulo}-${a.combustivel}`}>
                      <strong>{a.titulo} · {a.combustivel}</strong>
                      {a.estoqueAtual != null && (
                        <p>Estoque: {liters(a.estoqueAtual)} · Mínimo: {liters(a.estoqueMinimo)}</p>
                      )}
                      <small>{a.mensagem}</small>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          )}
          <div className="user-chip" title={`${displayName} · ${NIVEL_LABEL[user?.nivel] || ""}`}>
            <div className="avatar">{initials(displayName)}</div>
            <div className="user-meta">
              <span className="user-name">{displayName}</span>
              <span className="user-role">{NIVEL_LABEL[user?.nivel] || ""}</span>
            </div>
          </div>
        </div>
      </div>

      {!hideFilters && (
      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault();
          apply();
        }}
      >
        <div className="field">
          <label htmlFor="inicio">Período inicial</label>
          <input id="inicio" type="date" value={draft.inicio} onChange={(e) => change("inicio", e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="fim">Período final</label>
          <input id="fim" type="date" value={draft.fim} onChange={(e) => change("fim", e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="combustivel">Combustível</label>
          <select id="combustivel" value={draft.combustivel} onChange={(e) => change("combustivel", e.target.value)}>
            <option value="">Todos</option>
            {meta.combustiveis.map((c) => (
              <option key={c.id} value={c.nome}>{c.nome}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="bomba">Bomba</label>
          <select id="bomba" value={draft.bomba} onChange={(e) => change("bomba", e.target.value)}>
            <option value="">Todas</option>
            {meta.bombas.map((b) => (
              <option key={b.id} value={b.numero}>{b.numero}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="perfil">Perfil</label>
          <select id="perfil" value={draft.perfil} onChange={(e) => change("perfil", e.target.value)}>
            <option value="">Todos</option>
            {meta.perfis.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>
        <div className="filter-actions">
          <button className="btn primary" type="submit">Aplicar</button>
          <button className="btn ghost" type="button" onClick={clear}>Limpar</button>
        </div>
      </form>
      )}
      {!hideFilters && activeChips.length > 0 && (
        <div className="active-filters">
          {activeChips.map((chip) => (
            <span className="filter-pill" key={chip.field}>
              <em>{chip.label}</em>
              <strong>{chip.value}</strong>
              <button type="button" aria-label={`Remover ${chip.label}`} onClick={() => selectSlicer(chip.field, "")}>
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
    </header>
  );
}
