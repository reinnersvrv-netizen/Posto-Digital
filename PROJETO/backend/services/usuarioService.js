import { query } from "../db.js";
import { hashPassword } from "./password.js";
import { NIVEIS } from "./roles.js";
import { revokeUserSessions } from "./authService.js";
import crypto from "crypto";

function str(value, max) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  return text.slice(0, max);
}

function numId(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function fail(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  error.code = "VALIDATION";
  throw error;
}

function parseUsuarioLogin(value) {
  const usuario = str(value, 40).toLowerCase();
  if (!/^[a-z0-9._-]{3,40}$/.test(usuario)) {
    fail("Informe um usuário com 3 a 40 caracteres (letras, números, ponto, hífen ou underline).");
  }
  return usuario;
}

function parseNivel(value) {
  const nivel = str(value, 20);
  if (!NIVEIS.includes(nivel)) fail("Nível inválido. Use master, intermediario ou basico.");
  return nivel;
}

function parseAtivo(value, fallback = 1) {
  if (value === undefined || value === null || value === "") return fallback;
  if (value === true || value === 1 || value === "1" || value === "true" || value === "Ativo") return 1;
  if (value === false || value === 0 || value === "0" || value === "false" || value === "Inativo") return 0;
  fail("Situação inválida.");
}

function parseCpf(value) {
  const cpf = String(value ?? "").replace(/\D/g, "");
  if (cpf.length !== 11) fail("Informe um CPF válido.");
  if (/^(\d)\1{10}$/.test(cpf)) fail("Informe um CPF válido.");

  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += Number(cpf[i]) * (10 - i);
  let d1 = (sum * 10) % 11;
  if (d1 === 10) d1 = 0;
  if (d1 !== Number(cpf[9])) fail("Informe um CPF válido.");

  sum = 0;
  for (let i = 0; i < 10; i += 1) sum += Number(cpf[i]) * (11 - i);
  let d2 = (sum * 10) % 11;
  if (d2 === 10) d2 = 0;
  if (d2 !== Number(cpf[10])) fail("Informe um CPF válido.");

  return cpf;
}

function dupFail(error) {
  if (error.code === "ER_DUP_ENTRY") {
    const msg = String(error.message || "");
    if (msg.includes("uk_usuarios_cpf") || msg.includes("cpf")) {
      fail("Já existe um usuário com este CPF.");
    }
    fail("Já existe um usuário com este login.");
  }
  throw error;
}

function isMaster(row) {
  return row?.nivel === "master" || row?.nivel === "admin";
}

async function countMastersAtivos(exceptId = null) {
  const rows = exceptId
    ? await query("SELECT COUNT(*) AS n FROM usuarios WHERE nivel = 'master' AND ativo = 1 AND id <> ?", [exceptId])
    : await query("SELECT COUNT(*) AS n FROM usuarios WHERE nivel = 'master' AND ativo = 1");
  return Number(rows[0]?.n || 0);
}

async function mustExist(id) {
  const usuarioId = numId(id);
  if (!usuarioId) fail("Usuário inválido.");
  const rows = await query("SELECT id, nome, cpf, usuario, nivel, ativo FROM usuarios WHERE id = ?", [usuarioId]);
  if (!rows.length) fail("Usuário não encontrado.", 404);
  return rows[0];
}

export async function listarUsuarios() {
  return query(
    `SELECT id, nome, cpf, usuario, nivel, ativo, senha_provisoria,
            DATE_FORMAT(criado_em, '%Y-%m-%d %H:%i') AS criado_em
     FROM usuarios
     ORDER BY nome`
  );
}

export async function criarUsuario(body) {
  const nome = str(body.nome, 120);
  const cpf = parseCpf(body.cpf);
  const usuario = parseUsuarioLogin(body.usuario);
  const senha = String(body.senha ?? "");
  const nivel = parseNivel(body.nivel);
  const ativo = parseAtivo(body.ativo, 1);

  if (!nome) fail("Informe o nome.");
  if (senha.length < 4) fail("A senha deve ter pelo menos 4 caracteres.");

  const senhaHash = await hashPassword(senha);
  try {
    const result = await query(
      "INSERT INTO usuarios (nome, cpf, usuario, senha_hash, nivel, ativo) VALUES (?, ?, ?, ?, ?, ?)",
      [nome, cpf, usuario, senhaHash, nivel, ativo]
    );
    return { id: result.insertId, nome, cpf, usuario, nivel, ativo };
  } catch (error) {
    dupFail(error);
  }
}

export async function atualizarUsuario(id, body, actor) {
  const atual = await mustExist(id);
  const nome = str(body.nome, 120);
  const cpf = parseCpf(body.cpf);
  const usuario = parseUsuarioLogin(body.usuario);
  const nivel = parseNivel(body.nivel);
  const ativo = parseAtivo(body.ativo, Number(atual.ativo));
  const senha = body.senha == null ? "" : String(body.senha);

  if (!nome) fail("Informe o nome.");
  if (senha && senha.length < 4) fail("A senha deve ter pelo menos 4 caracteres.");

  const isLastMaster = isMaster(atual) && Number(atual.ativo) && (await countMastersAtivos(atual.id)) === 0;
  if (isMaster(atual) && nivel !== "master") {
    fail("Não é possível alterar o nível de um usuário master.");
  }
  if (isLastMaster && !ativo) {
    fail("É necessário manter pelo menos um usuário master ativo.");
  }

  if (actor?.id && Number(actor.id) === Number(atual.id) && !ativo) {
    fail("Você não pode inativar o próprio usuário.");
  }

  const fields = [nome, cpf, usuario, nivel, ativo];
  let sql = "UPDATE usuarios SET nome = ?, cpf = ?, usuario = ?, nivel = ?, ativo = ?";
  if (senha) {
    sql += ", senha_hash = ?, senha_provisoria = 1";
    fields.push(await hashPassword(senha));
  }
  sql += " WHERE id = ?";
  fields.push(atual.id);

  try {
    await query(sql, fields);
  } catch (error) {
    dupFail(error);
  }

  if (senha) revokeUserSessions(atual.id);

  return { id: atual.id, nome, cpf, usuario, nivel, ativo, senha_provisoria: senha ? 1 : Number(atual.senha_provisoria || 0) };
}

function gerarTextoSenha() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(8);
  let senha = "";
  for (const byte of bytes) senha += chars[byte % chars.length];
  return senha;
}

export async function gerarSenhaProvisoria(id) {
  const atual = await mustExist(id);
  const senha = gerarTextoSenha();
  await query(
    "UPDATE usuarios SET senha_hash = ?, senha_provisoria = 1 WHERE id = ?",
    [await hashPassword(senha), atual.id]
  );
  revokeUserSessions(atual.id);
  return { id: atual.id, usuario: atual.usuario, nome: atual.nome, senha };
}

export async function excluirUsuario(id, actor) {
  const atual = await mustExist(id);
  if (isMaster(atual)) {
    fail("Não é possível excluir um usuário master.");
  }
  if (actor?.id && Number(actor.id) === Number(atual.id)) {
    fail("Você não pode excluir o próprio usuário.");
  }
  await query("DELETE FROM usuarios WHERE id = ?", [atual.id]);
  return { id: atual.id };
}
