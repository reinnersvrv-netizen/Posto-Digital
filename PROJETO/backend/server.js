import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { ping } from "./db.js";
import { requireAuth } from "./services/authService.js";
import { requirePerm } from "./services/roles.js";
import { login, logout, trocarSenha } from "./controllers/authController.js";
import dashboardRouter from "./routes/dashboard.js";
import cadastroRouter from "./routes/cadastro.js";
import { ensureLancamentos } from "./services/cadastroService.js";

ensureLancamentos().catch((error) => {
  console.error("[cadastro] Não foi possível preparar receitas/despesas:", error.message);
});

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3001);
const corsOrigin = process.env.CORS_ORIGIN || "http://localhost:5173";

function isAllowedOrigin(origin) {
  if (!origin) return true;
  const allowed = corsOrigin.split(",").map((s) => s.trim()).filter(Boolean);
  if (allowed.includes("*") || allowed.includes(origin)) return true;
  try {
    return new URL(origin).hostname.endsWith(".vercel.app");
  } catch {
    return false;
  }
}

app.use(cors({
  origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Accept"]
}));
app.use(express.json());

app.get("/api/health", async (_req, res) => {
  try {
    await ping();
    res.json({
      ok: true,
      db: true,
      service: "posto-inteligente-api",
      timestamp: new Date().toISOString()
    });
  } catch {
    res.status(503).json({
      ok: false,
      db: false,
      service: "posto-inteligente-api",
      message: "API no ar, mas o MySQL não respondeu.",
      timestamp: new Date().toISOString()
    });
  }
});

app.post("/api/login", login);
app.post("/api/logout", logout);
app.post("/api/trocar-senha", requireAuth, trocarSenha);

app.use("/api/dashboard", requireAuth, requirePerm("dashboards"), dashboardRouter);
app.use("/api/cadastro", requireAuth, cadastroRouter);

app.use("/api", (_req, res) => {
  res.status(404).json({
    error: true,
    code: "NOT_FOUND",
    message: "Endpoint não encontrado."
  });
});

app.use((error, _req, res, _next) => {
  console.error("[server]", error.message);
  res.status(500).json({
    error: true,
    code: "INTERNAL",
    message: "Não foi possível carregar os dados. Verifique a conexão com o servidor."
  });
});

if (!process.env.VERCEL) {
  const host = process.env.HOST || "127.0.0.1";
  app.listen(PORT, host, () => {
    console.log(`Posto Inteligente API em http://${host}:${PORT}`);
    console.log(`Health: http://${host}:${PORT}/api/health`);
    console.log(`CORS: ${corsOrigin}`);
  });
}

export default app;
