import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  Fuel,
  Gauge,
  Users,
  TrafficCone,
  ShieldAlert,
  Truck,
  CircleDollarSign,
  ClipboardPlus,
  ClipboardList,
  UserCog,
  House,
  LogOut,
  ChevronDown
} from "lucide-react";
import { useAuth } from "../auth";
import { can } from "../roles";

const dashboardItems = [
  { to: "/gerencial", label: "Visão Gerencial", icon: Gauge, perm: "dashboards" },
  { to: "/faturamento", label: "Faturamento", icon: CircleDollarSign, perm: "dashboards" },
  { to: "/clientes", label: "Clientes e Vendas", icon: Users, perm: "dashboards" },
  { to: "/trafego", label: "Tráfego e Atendimento", icon: TrafficCone, perm: "dashboards" },
  { to: "/seguranca", label: "Segurança", icon: ShieldAlert, perm: "dashboards" },
  { to: "/logistica", label: "Logística", icon: Truck, perm: "dashboards" }
];

export default function Sidebar({ open, onNavigate }) {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const cadastroOpenDefault = location.pathname.startsWith("/cadastro");
  const [cadastroOpen, setCadastroOpen] = useState(cadastroOpenDefault);

  useEffect(() => {
    if (location.pathname.startsWith("/cadastro")) setCadastroOpen(true);
  }, [location.pathname]);

  const cadastroItems = [
    { to: "/cadastro", label: "Registros", icon: ClipboardList, end: true, perm: "cadastro" },
    { to: "/cadastro/usuarios", label: "Usuários", icon: UserCog, perm: "usuarios" }
  ].filter((item) => can(user, item.perm));

  const visibleDashboards = dashboardItems.filter((item) => !item.perm || can(user, item.perm));

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <aside className={`sidebar ${open ? "open" : ""}`}>
      <div className="brand">
        <NavLink to="/" className="brand-link" onClick={onNavigate}>
          <div className="brand-mark" aria-hidden="true">
            <Fuel size={22} strokeWidth={2.2} />
          </div>
          <div className="brand-text">
            <strong>POSTO</strong>
            <span>INTELIGENTE</span>
          </div>
        </NavLink>
      </div>
      <nav className="nav">
        <NavLink
          to="/"
          end
          title="Início"
          className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          onClick={onNavigate}
        >
          <House size={18} />
          <span>Início</span>
        </NavLink>

        {cadastroItems.length > 0 && (
          <div className="nav-group">
            <button
              type="button"
              className={`nav-item nav-group-btn ${location.pathname.startsWith("/cadastro") ? "current" : ""}`}
              onClick={() => setCadastroOpen((v) => !v)}
              aria-expanded={cadastroOpen}
            >
              <ClipboardPlus size={18} />
              <span>Cadastro</span>
              <ChevronDown size={16} className={`nav-caret ${cadastroOpen ? "open" : ""}`} />
            </button>
            {cadastroOpen && (
              <div className="nav-sub">
                {cadastroItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      title={item.label}
                      className={({ isActive }) => `nav-item sub ${isActive ? "active" : ""}`}
                      onClick={onNavigate}
                    >
                      <Icon size={16} />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {visibleDashboards.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={item.label}
              className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
              onClick={onNavigate}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
      <div className="sidebar-foot">
        <span>Painel analítico · 2026</span>
        <span>Desenvolvido: Phylip Raphaell e Estagiários</span>
        <button className="logout-btn" type="button" onClick={handleLogout}>
          <LogOut size={16} />
          Sair
        </button>
      </div>
    </aside>
  );
}
