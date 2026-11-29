import { createContext, useContext, useMemo, useState } from "react";
import { changePasswordRequest, loginRequest, logoutRequest, setAuthToken } from "./api";
import { homePath } from "./roles";

const STORAGE_TOKEN = "posto_token";
const STORAGE_USER = "posto_user";
const STORAGE_NAME = "posto_nome";
const STORAGE_NIVEL = "posto_nivel";
const STORAGE_ID = "posto_id";
const STORAGE_TROCAR = "posto_trocar_senha";

const AuthContext = createContext(null);

function readStoredUser() {
  const token = sessionStorage.getItem(STORAGE_TOKEN);
  const usuario = sessionStorage.getItem(STORAGE_USER);
  const nome = sessionStorage.getItem(STORAGE_NAME) || usuario;
  const nivel = sessionStorage.getItem(STORAGE_NIVEL);
  const id = Number(sessionStorage.getItem(STORAGE_ID));
  const trocarSenha = sessionStorage.getItem(STORAGE_TROCAR) === "1";
  if (!token || !usuario || !nivel) {
    sessionStorage.removeItem(STORAGE_TOKEN);
    sessionStorage.removeItem(STORAGE_USER);
    sessionStorage.removeItem(STORAGE_NAME);
    sessionStorage.removeItem(STORAGE_NIVEL);
    sessionStorage.removeItem(STORAGE_ID);
    sessionStorage.removeItem(STORAGE_TROCAR);
    return null;
  }
  setAuthToken(token);
  return { token, id: id || null, usuario, nome, nivel, trocarSenha };
}

function persistUser(data) {
  sessionStorage.setItem(STORAGE_TOKEN, data.token);
  sessionStorage.setItem(STORAGE_USER, data.usuario);
  sessionStorage.setItem(STORAGE_NAME, data.nome || data.usuario);
  sessionStorage.setItem(STORAGE_NIVEL, data.nivel);
  sessionStorage.setItem(STORAGE_ID, String(data.id || ""));
  sessionStorage.setItem(STORAGE_TROCAR, data.trocar_senha || data.trocarSenha ? "1" : "0");
  setAuthToken(data.token);
}

function clearUser() {
  sessionStorage.removeItem(STORAGE_TOKEN);
  sessionStorage.removeItem(STORAGE_USER);
  sessionStorage.removeItem(STORAGE_NAME);
  sessionStorage.removeItem(STORAGE_NIVEL);
  sessionStorage.removeItem(STORAGE_ID);
  sessionStorage.removeItem(STORAGE_TROCAR);
  setAuthToken(null);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);

  const value = useMemo(() => ({
    user,
    homePath: homePath(user),
    async login(usuario, senha) {
      const payload = await loginRequest(usuario, senha);
      const data = payload.data;
      persistUser(data);
      setUser({
        token: data.token,
        id: data.id,
        usuario: data.usuario,
        nome: data.nome || data.usuario,
        nivel: data.nivel,
        trocarSenha: Boolean(data.trocar_senha)
      });
      return data;
    },
    async changePassword(senha) {
      const payload = await changePasswordRequest(senha);
      const data = { ...user, ...payload.data, trocar_senha: false, token: user.token };
      persistUser(data);
      setUser({
        token: data.token,
        id: data.id,
        usuario: data.usuario,
        nome: data.nome || data.usuario,
        nivel: data.nivel,
        trocarSenha: false
      });
      return data;
    },
    async logout() {
      try {
        await logoutRequest();
      } catch {
        /* ignore */
      }
      clearUser();
      setUser(null);
    }
  }), [user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return ctx;
}
