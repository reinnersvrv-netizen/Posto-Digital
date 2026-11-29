import { login as doLogin, logout as doLogout, trocarSenha as doTrocarSenha } from "../services/authService.js";

export async function login(req, res) {
  try {
    const data = await doLogin(req.body?.usuario, req.body?.senha);
    res.json({ ok: true, data });
  } catch (error) {
    res.status(error.status || 401).json({
      error: true,
      code: "AUTH",
      message: error.message || "Usuário ou senha inválidos."
    });
  }
}

export function logout(req, res) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  doLogout(token);
  res.json({ ok: true });
}

export async function trocarSenha(req, res) {
  try {
    const data = await doTrocarSenha(req.user.id, req.body?.senha);
    res.json({ ok: true, data });
  } catch (error) {
    res.status(error.status || 400).json({
      error: true,
      code: error.code || "AUTH",
      message: error.message || "Não foi possível trocar a senha."
    });
  }
}
