import crypto from "crypto";
import pool, { query } from "../db.js";
import { hashPassword, verifyPassword } from "./password.js";

const sessions = new Map();

const CREATE_USUARIOS_SQL = `CREATE TABLE IF NOT EXISTS usuarios (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome VARCHAR(120) NOT NULL,
  cpf CHAR(11) NULL,
  usuario VARCHAR(40) NOT NULL,
  senha_hash VARCHAR(255) NOT NULL,
  nivel ENUM('master', 'intermediario', 'basico') NOT NULL DEFAULT 'basico',
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  senha_provisoria TINYINT(1) NOT NULL DEFAULT 0,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_usuarios_usuario (usuario),
  UNIQUE KEY uk_usuarios_cpf (cpf),
  INDEX idx_usuarios_nivel (nivel)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

async function migrateNiveis() {
  const cols = await query("SHOW COLUMNS FROM usuarios LIKE 'nivel'");
  const type = String(cols[0]?.Type || "").toLowerCase();
  if (type.includes("master")) return;

  await pool.query("ALTER TABLE usuarios MODIFY COLUMN nivel VARCHAR(20) NOT NULL DEFAULT 'basico'");
  await query("UPDATE usuarios SET nivel = 'master' WHERE nivel IN ('admin', 'Administrador')");
  await query("UPDATE usuarios SET nivel = 'intermediario' WHERE nivel IN ('gerente', 'Gerente')");
  await query("UPDATE usuarios SET nivel = 'basico' WHERE nivel IN ('secretaria', 'Secretaria')");
  await pool.query(
    "ALTER TABLE usuarios MODIFY COLUMN nivel ENUM('master', 'intermediario', 'basico') NOT NULL DEFAULT 'basico'"
  );
}

async function ensureCpfColumn() {
  const cols = await query("SHOW COLUMNS FROM usuarios LIKE 'cpf'");
  if (cols.length) return;
  await pool.query("ALTER TABLE usuarios ADD COLUMN cpf CHAR(11) NULL AFTER nome");
  await pool.query("ALTER TABLE usuarios ADD UNIQUE KEY uk_usuarios_cpf (cpf)");
}

async function ensureSenhaProvisoriaColumn() {
  const cols = await query("SHOW COLUMNS FROM usuarios LIKE 'senha_provisoria'");
  if (cols.length) return;
  await pool.query("ALTER TABLE usuarios ADD COLUMN senha_provisoria TINYINT(1) NOT NULL DEFAULT 0 AFTER ativo");
}

async function ensureAuthSchema() {
  await pool.query(CREATE_USUARIOS_SQL);
  await migrateNiveis();
  await ensureCpfColumn();
  await ensureSenhaProvisoriaColumn();

  const defaults = [
    ["Master", String(process.env.ADMIN_USER || "admin").trim().toLowerCase(), process.env.ADMIN_PASSWORD || "admin", "master"],
    ["Intermediário", "intermediario", "intermediario", "intermediario"],
    ["Básico", "basico", "basico", "basico"]
  ];

  for (const [nome, usuario, senha, nivel] of defaults) {
    const existing = await query("SELECT id FROM usuarios WHERE usuario = ? LIMIT 1", [usuario]);
    if (existing.length) continue;
    const senhaHash = await hashPassword(senha);
    await query(
      "INSERT INTO usuarios (nome, usuario, senha_hash, nivel, ativo) VALUES (?, ?, ?, ?, 1)",
      [nome, usuario, senhaHash, nivel]
    );
    console.log(`[auth] Usuário criado: ${usuario} (${nivel})`);
  }
}

export const schemaReady = ensureAuthSchema().catch((error) => {
  console.error("[auth] Não foi possível preparar a tabela de usuários:", error.message);
  throw error;
});

function publicUser(row) {
  return {
    id: row.id,
    usuario: row.usuario,
    nome: row.nome,
    nivel: row.nivel,
    trocar_senha: Boolean(Number(row.senha_provisoria))
  };
}

export async function findActiveByUsuario(usuario) {
  const rows = await query(
    "SELECT id, nome, usuario, senha_hash, nivel, ativo, senha_provisoria FROM usuarios WHERE usuario = ? LIMIT 1",
    [String(usuario || "").trim().toLowerCase()]
  );
  return rows[0] || null;
}

export async function findActiveById(id) {
  const rows = await query(
    "SELECT id, nome, usuario, nivel, ativo, senha_provisoria FROM usuarios WHERE id = ? LIMIT 1",
    [id]
  );
  const row = rows[0];
  if (!row || !Number(row.ativo)) return null;
  return row;
}

export function revokeUserSessions(userId) {
  const id = Number(userId);
  for (const [token, session] of sessions.entries()) {
    if (Number(session.id) === id) sessions.delete(token);
  }
}

export async function login(usuario, senha) {
  await schemaReady;
  const row = await findActiveByUsuario(usuario);
  const ok = row && Number(row.ativo) && await verifyPassword(senha, row.senha_hash);
  if (!ok) {
    const error = new Error("Usuário ou senha inválidos.");
    error.status = 401;
    error.code = "AUTH";
    throw error;
  }

  const token = crypto.randomBytes(24).toString("hex");
  const user = publicUser(row);
  sessions.set(token, { id: user.id, createdAt: Date.now() });
  return { token, ...user };
}

export async function trocarSenha(userId, novaSenha) {
  await schemaReady;
  const senha = String(novaSenha ?? "");
  if (senha.length < 4) {
    const error = new Error("A nova senha deve ter pelo menos 4 caracteres.");
    error.status = 400;
    error.code = "VALIDATION";
    throw error;
  }
  const hash = await hashPassword(senha);
  await query(
    "UPDATE usuarios SET senha_hash = ?, senha_provisoria = 0 WHERE id = ?",
    [hash, userId]
  );
  const row = await findActiveById(userId);
  if (!row) {
    const error = new Error("Sessão expirada. Faça login novamente.");
    error.status = 401;
    error.code = "AUTH";
    throw error;
  }
  return publicUser(row);
}

export function logout(token) {
  if (token) sessions.delete(token);
}

export function getSession(token) {
  if (!token) return null;
  return sessions.get(token) || null;
}

export async function requireAuth(req, res, next) {
  try {
    await schemaReady;
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    const session = getSession(token);
    if (!session) {
      return res.status(401).json({
        error: true,
        code: "UNAUTHORIZED",
        message: "Sessão expirada. Faça login novamente."
      });
    }

    const row = await findActiveById(session.id);
    if (!row) {
      sessions.delete(token);
      return res.status(401).json({
        error: true,
        code: "UNAUTHORIZED",
        message: "Sessão expirada. Faça login novamente."
      });
    }

    req.user = publicUser(row);
    const changingPassword = req.method === "POST" && String(req.path || "").endsWith("/trocar-senha");
    if (req.user.trocar_senha && !changingPassword) {
      return res.status(403).json({
        error: true,
        code: "PASSWORD_CHANGE_REQUIRED",
        message: "Troque a senha provisória para continuar."
      });
    }
    return next();
  } catch (error) {
    return next(error);
  }
}
