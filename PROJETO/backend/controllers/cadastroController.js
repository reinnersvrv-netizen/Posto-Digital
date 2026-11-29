import {
  getOpcoes,
  criarCliente,
  criarVeiculo,
  criarAbastecimento,
  criarOcorrencia,
  criarEstoque,
  atualizarCliente,
  excluirCliente,
  atualizarVeiculo,
  excluirVeiculo,
  atualizarAbastecimento,
  excluirAbastecimento,
  atualizarOcorrencia,
  excluirOcorrencia,
  atualizarEstoque,
  excluirEstoque,
  criarLancamento,
  atualizarLancamento,
  excluirLancamento
} from "../services/cadastroService.js";
import {
  listarUsuarios,
  criarUsuario,
  atualizarUsuario,
  excluirUsuario,
  gerarSenhaProvisoria
} from "../services/usuarioService.js";

function handleError(res, error) {
  console.error("[cadastro]", error.code || error.name, error.message);

  if (error.status === 404) {
    return res.status(404).json({
      error: true,
      code: "NOT_FOUND",
      message: error.message
    });
  }

  if (error.status === 400 || error.code === "VALIDATION") {
    return res.status(error.status || 400).json({
      error: true,
      code: "VALIDATION",
      message: error.message
    });
  }

  if (error.code === "ECONNREFUSED" || error.code === "PROTOCOL_CONNECTION_LOST") {
    return res.status(503).json({
      error: true,
      code: "DB_UNAVAILABLE",
      message: "Não foi possível conectar ao banco de dados. Verifique se o MySQL está em execução."
    });
  }

  if (typeof error.code === "string" && error.code.startsWith("ER_")) {
    return res.status(500).json({
      error: true,
      code: "SQL_ERROR",
      message: "Não foi possível salvar os dados. Verifique os campos e tente novamente."
    });
  }

  return res.status(500).json({
    error: true,
    code: "INTERNAL",
    message: "Não foi possível salvar os dados. Verifique a conexão com o servidor."
  });
}

async function run(res, factory, successStatus = 201) {
  try {
    const data = await factory();
    res.status(successStatus).json({ ok: true, data });
  } catch (error) {
    handleError(res, error);
  }
}

export function opcoes(_req, res) {
  return run(res, () => getOpcoes(), 200);
}

export function cliente(req, res) {
  return run(res, () => criarCliente(req.body || {}));
}

export function veiculo(req, res) {
  return run(res, () => criarVeiculo(req.body || {}));
}

export function abastecimento(req, res) {
  return run(res, () => criarAbastecimento(req.body || {}));
}

export function ocorrencia(req, res) {
  return run(res, () => criarOcorrencia(req.body || {}));
}

export function estoque(req, res) {
  return run(res, () => criarEstoque(req.body || {}));
}

export function putCliente(req, res) {
  return run(res, () => atualizarCliente(req.params.id, req.body || {}), 200);
}

export function deleteCliente(req, res) {
  return run(res, () => excluirCliente(req.params.id), 200);
}

export function putVeiculo(req, res) {
  return run(res, () => atualizarVeiculo(req.params.id, req.body || {}), 200);
}

export function deleteVeiculo(req, res) {
  return run(res, () => excluirVeiculo(req.params.id), 200);
}

export function putAbastecimento(req, res) {
  return run(res, () => atualizarAbastecimento(req.params.id, req.body || {}), 200);
}

export function deleteAbastecimento(req, res) {
  return run(res, () => excluirAbastecimento(req.params.id), 200);
}

export function putOcorrencia(req, res) {
  return run(res, () => atualizarOcorrencia(req.params.id, req.body || {}), 200);
}

export function deleteOcorrencia(req, res) {
  return run(res, () => excluirOcorrencia(req.params.id), 200);
}

export function putEstoque(req, res) {
  return run(res, () => atualizarEstoque(req.params.id, req.body || {}), 200);
}

export function deleteEstoque(req, res) {
  return run(res, () => excluirEstoque(req.params.id), 200);
}

export function usuarios(_req, res) {
  return run(res, () => listarUsuarios(), 200);
}

export function postUsuario(req, res) {
  return run(res, () => criarUsuario(req.body || {}));
}

export function putUsuario(req, res) {
  return run(res, () => atualizarUsuario(req.params.id, req.body || {}, req.user), 200);
}

export function deleteUsuario(req, res) {
  return run(res, () => excluirUsuario(req.params.id, req.user), 200);
}

export function senhaProvisoria(req, res) {
  return run(res, () => gerarSenhaProvisoria(req.params.id), 200);
}

export function receita(req, res) {
  return run(res, () => criarLancamento(req.body || {}, "Receita"));
}

export function putReceita(req, res) {
  return run(res, () => atualizarLancamento(req.params.id, req.body || {}, "Receita"), 200);
}

export function despesa(req, res) {
  return run(res, () => criarLancamento(req.body || {}, "Despesa"));
}

export function putDespesa(req, res) {
  return run(res, () => atualizarLancamento(req.params.id, req.body || {}, "Despesa"), 200);
}

export function deleteLancamento(req, res) {
  return run(res, () => excluirLancamento(req.params.id), 200);
}
