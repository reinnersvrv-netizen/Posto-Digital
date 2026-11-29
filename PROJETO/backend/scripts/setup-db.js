import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import mysql from "mysql2/promise";
import dotenv from "dotenv";
import { hashPassword } from "../services/password.js";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sqlDir = path.join(__dirname, "../sql");

const files = [
  "01_database.sql",
  "02_tables.sql",
  "03_seed.sql",
  "04_views.sql",
  "06_usuarios.sql"
];

function splitStatements(sql) {
  const cleaned = sql
    .replace(/^\s*--.*$/gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  return cleaned
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

async function seedUsers(conn) {
  await conn.query("USE posto_inteligente");
  const [rows] = await conn.query("SELECT COUNT(*) AS n FROM usuarios");
  if (Number(rows[0]?.n) > 0) return;

  const users = [
    ["Master", "admin", process.env.ADMIN_PASSWORD || "admin", "master"],
    ["Intermediário", "intermediario", "intermediario", "intermediario"],
    ["Básico", "basico", "basico", "basico"]
  ];

  for (const [nome, usuario, senha, nivel] of users) {
    const senhaHash = await hashPassword(senha);
    await conn.query(
      "INSERT INTO usuarios (nome, usuario, senha_hash, nivel, ativo) VALUES (?, ?, ?, ?, 1)",
      [nome, usuario, senhaHash, nivel]
    );
  }

  console.log("Usuários iniciais: admin/admin (master) · intermediario/intermediario · basico/basico");
}

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    multipleStatements: true,
    charset: "utf8mb4"
  });

  try {
    for (const file of files) {
      const full = path.join(sqlDir, file);
      if (!fs.existsSync(full)) {
        throw new Error(`Arquivo SQL não encontrado: ${file}`);
      }
      const sql = fs.readFileSync(full, "utf8");
      console.log(`→ executando ${file}`);
      const statements = splitStatements(sql);
      for (const stmt of statements) {
        await conn.query(stmt);
      }
    }
    await seedUsers(conn);
    console.log("Banco posto_inteligente criado e populado com sucesso.");
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error("Falha no setup do banco:", err.message);
  process.exit(1);
});
