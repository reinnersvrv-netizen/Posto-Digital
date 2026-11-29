const BASE = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
const TIMEOUT_MS = 20000;
let authToken = sessionStorage.getItem("posto_token");

export function setAuthToken(token) {
  authToken = token || null;
}

function buildQuery(filters = {}) {
  const params = new URLSearchParams();
  if (filters.inicio) params.set("inicio", filters.inicio);
  if (filters.fim) params.set("fim", filters.fim);
  if (filters.combustivel) params.set("combustivel", filters.combustivel);
  if (filters.bomba) params.set("bomba", filters.bomba);
  if (filters.perfil) params.set("perfil", filters.perfil);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${BASE}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...(options.headers || {})
      }
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      if (response.status === 403 && payload?.code === "PASSWORD_CHANGE_REQUIRED") {
        sessionStorage.setItem("posto_trocar_senha", "1");
        if (window.location.pathname !== "/login") {
          window.location.assign("/login");
        }
      }
      if (response.status === 401 && !path.startsWith("/login") && path !== "/trocar-senha") {
        sessionStorage.removeItem("posto_token");
        sessionStorage.removeItem("posto_user");
        authToken = null;
        if (window.location.pathname !== "/login") {
          window.location.assign("/login");
        }
      }
      const message = payload?.message || "Não foi possível carregar os dados. Verifique a conexão com o servidor.";
      const error = new Error(message);
      error.status = response.status;
      error.code = payload?.code;
      throw error;
    }

    return payload;
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("A consulta excedeu o tempo limite. Tente novamente.");
    }
    if (error.message && error.status) throw error;
    throw new Error("Não foi possível carregar os dados. Verifique a conexão com o servidor.");
  } finally {
    clearTimeout(timer);
  }
}

export function loginRequest(usuario, senha) {
  return request("/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usuario, senha })
  });
}

export function logoutRequest() {
  return request("/logout", { method: "POST" });
}

export function changePasswordRequest(senha) {
  return request("/trocar-senha", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ senha })
  });
}

export function gerarSenhaProvisoria(id) {
  return request(`/cadastro/usuarios/${id}/senha-provisoria`, { method: "POST" });
}

export function fetchMeta() {
  return request("/dashboard/meta");
}

export function fetchDashboard(resource, filters) {
  return request(`/dashboard/${resource}${buildQuery(filters)}`);
}

export function fetchCadastroOpcoes() {
  return request("/cadastro/opcoes");
}

export function fetchUsuarios() {
  return request("/cadastro/usuarios");
}

export function saveCadastro(resource, payload) {
  return request(`/cadastro/${resource}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

export function updateCadastro(resource, id, payload) {
  return request(`/cadastro/${resource}/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

export function deleteCadastro(resource, id) {
  return request(`/cadastro/${resource}/${id}`, { method: "DELETE" });
}

export function exportCsv(filename, columns, rows) {
  if (!rows?.length) return;
  const escape = (value) => {
    if (value === null || value === undefined) return "";
    const text = String(value);
    if (/[",;\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
    return text;
  };
  const header = columns.map((c) => escape(c.label)).join(";");
  const body = rows.map((row) => columns.map((c) => escape(typeof c.value === "function" ? c.value(row) : row[c.key])).join(";")).join("\n");
  const blob = new Blob([`\uFEFF${header}\n${body}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
