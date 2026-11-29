import {
  parseFilters,
  getMeta,
  getOverview,
  getCustomers,
  getTraffic,
  getSecurity,
  getLogistics,
  getFaturamento
} from "../services/dashboardService.js";

function handleError(res, error) {
  console.error("[dashboard]", error.code || error.name, error.message);

  if (error.code === "ECONNREFUSED" || error.code === "PROTOCOL_CONNECTION_LOST" || error.code === "ENOTFOUND") {
    return res.status(503).json({
      error: true,
      code: "DB_UNAVAILABLE",
      message: "Não foi possível conectar ao banco de dados. Verifique se o MySQL está em execução."
    });
  }

  if (error.code === "ER_ACCESS_DENIED_ERROR") {
    return res.status(503).json({
      error: true,
      code: "DB_AUTH",
      message: "Falha de autenticação no MySQL. Verifique as credenciais no arquivo .env."
    });
  }

  if (typeof error.code === "string" && error.code.startsWith("ER_")) {
    return res.status(500).json({
      error: true,
      code: "SQL_ERROR",
      message: "Não foi possível carregar os dados. Verifique a conexão com o servidor."
    });
  }

  return res.status(500).json({
    error: true,
    code: "INTERNAL",
    message: "Não foi possível carregar os dados. Verifique a conexão com o servidor."
  });
}

async function run(res, factory) {
  try {
    const data = await factory();
    res.json(data);
  } catch (error) {
    handleError(res, error);
  }
}

export function meta(req, res) {
  return run(res, () => getMeta());
}

export function overview(req, res) {
  const filters = parseFilters(req.query);
  return run(res, () => getOverview(filters));
}

export function customers(req, res) {
  const filters = parseFilters(req.query);
  return run(res, () => getCustomers(filters));
}

export function traffic(req, res) {
  const filters = parseFilters(req.query);
  return run(res, () => getTraffic(filters));
}

export function security(req, res) {
  const filters = parseFilters(req.query);
  return run(res, () => getSecurity(filters));
}

export function logistics(req, res) {
  const filters = parseFilters(req.query);
  return run(res, () => getLogistics(filters));
}

export function faturamento(req, res) {
  const filters = parseFilters(req.query);
  return run(res, () => getFaturamento(filters));
}
