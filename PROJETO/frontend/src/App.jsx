import { Navigate, Route, Routes } from "react-router-dom";
import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "./auth";
import { FilterProvider } from "./filters";
import { can, homePath } from "./roles";
import Sidebar from "./components/Sidebar";
import Overview from "./pages/Overview";
import Customers from "./pages/Customers";
import Traffic from "./pages/Traffic";
import Security from "./pages/Security";
import Logistics from "./pages/Logistics";
import Faturamento from "./pages/Faturamento";
import Cadastro from "./pages/Cadastro";
import Usuarios from "./pages/Usuarios";
import Login from "./pages/Login";
import Home from "./pages/Home";

function RequirePerm({ perm, children }) {
  const { user } = useAuth();
  if (!can(user, perm)) return <Navigate to={homePath(user)} replace />;
  return children;
}

function ProtectedShell() {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const openMenu = () => setMenuOpen(true);

  useEffect(() => {
    document.body.classList.toggle("nav-open", menuOpen);
    return () => document.body.classList.remove("nav-open");
  }, [menuOpen]);

  if (!user) return <Navigate to="/login" replace />;
  if (user.trocarSenha) return <Navigate to="/login" replace />;

  return (
    <FilterProvider>
      <div className="layout">
        {menuOpen && <div className="backdrop" onClick={() => setMenuOpen(false)} />}
        <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />
        <div className="content">
          <Routes>
            <Route path="/" element={<Home onMenu={openMenu} />} />
            <Route path="/cadastro" element={<Cadastro onMenu={openMenu} />} />
            <Route
              path="/cadastro/usuarios"
              element={(
                <RequirePerm perm="usuarios">
                  <Usuarios onMenu={openMenu} />
                </RequirePerm>
              )}
            />
            <Route
              path="/gerencial"
              element={(
                <RequirePerm perm="dashboards">
                  <Overview onMenu={openMenu} />
                </RequirePerm>
              )}
            />
            <Route
              path="/faturamento"
              element={(
                <RequirePerm perm="dashboards">
                  <Faturamento onMenu={openMenu} />
                </RequirePerm>
              )}
            />
            <Route
              path="/clientes"
              element={(
                <RequirePerm perm="dashboards">
                  <Customers onMenu={openMenu} />
                </RequirePerm>
              )}
            />
            <Route
              path="/trafego"
              element={(
                <RequirePerm perm="dashboards">
                  <Traffic onMenu={openMenu} />
                </RequirePerm>
              )}
            />
            <Route
              path="/seguranca"
              element={(
                <RequirePerm perm="dashboards">
                  <Security onMenu={openMenu} />
                </RequirePerm>
              )}
            />
            <Route
              path="/logistica"
              element={(
                <RequirePerm perm="dashboards">
                  <Logistics onMenu={openMenu} />
                </RequirePerm>
              )}
            />
            <Route path="*" element={<Navigate to={homePath(user)} replace />} />
          </Routes>
        </div>
      </div>
    </FilterProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/*" element={<ProtectedShell />} />
      </Routes>
    </AuthProvider>
  );
}
