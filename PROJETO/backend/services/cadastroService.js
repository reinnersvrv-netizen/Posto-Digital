import pool, { query, withTransaction } from "../db.js";

const CREATE_LANCAMENTOS_SQL = `CREATE TABLE IF NOT EXISTS lancamentos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  tipo ENUM('Receita', 'Despesa') NOT NULL,
  descricao VARCHAR(160) NOT NULL,
  categoria VARCHAR(80) NOT NULL,
  valor DECIMAL(12,2) NOT NULL,
  data_movimento DATE NOT NULL,
  observacao VARCHAR(255) NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_lanc_data (data_movimento),
  INDEX idx_lanc_tipo (tipo),
  INDEX idx_lanc_categoria (categoria)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

const CATEGORIAS_RECEITA = ["Conveniência", "Serviços", "Aluguel de espaço", "Lavagem", "Outros"];
const CATEGORIAS_DESPESA = [
  "Compra de combustível",
  "Folha de pagamento",
  "Energia",
  "Aluguel",
  "Manutenção",
  "Impostos",
  "Logística",
  "Outros"
];

let lancamentosReady;

export function ensureLancamentos() {
  if (!lancamentosReady) lancamentosReady = prepareLancamentos();
  return lancamentosReady;
}

async function prepareLancamentos() {
  await pool.query(CREATE_LANCAMENTOS_SQL);
  const [{ n }] = await query("SELECT COUNT(*) AS n FROM lancamentos");
  if (Number(n) > 0) return;

  const rows = [];
  const months = ["01", "02", "03", "04", "05", "06", "07", "08"];
  months.forEach((mm, i) => {
    const day = String(5 + (i % 4)).padStart(2, "0");
    const data = `2026-${mm}-${day}`;
    rows.push(["Despesa", "Aluguel do posto", "Aluguel", 4800, data, "Contrato mensal"]);
    rows.push(["Despesa", "Folha do mês", "Folha de pagamento", 9200 + i * 80, data, null]);
    rows.push(["Despesa", "Energia elétrica", "Energia", 1650 + i * 40, data, null]);
    rows.push(["Despesa", "Compra de combustível", "Compra de combustível", 16500 + i * 420, `2026-${mm}-12`, "Reposição de tanques"]);
    rows.push(["Despesa", "Impostos e taxas", "Impostos", 1100 + i * 20, `2026-${mm}-20`, null]);
    if (i % 2 === 0) rows.push(["Despesa", "Manutenção de bombas", "Manutenção", 620 + i * 30, `2026-${mm}-18`, null]);
    rows.push(["Receita", "Vendas da conveniência", "Conveniência", 1800 + i * 160, `2026-${mm}-28`, "Loja de conveniência"]);
    rows.push(["Receita", "Serviços de calibragem e óleo", "Serviços", 420 + i * 35, `2026-${mm}-22`, null]);
    if (i === 2 || i === 5) rows.push(["Receita", "Locação de espaço", "Aluguel de espaço", 1500, `2026-${mm}-10`, "Quiosque"]);
  });

  for (const row of rows) {
    await query(
      "INSERT INTO lancamentos (tipo, descricao, categoria, valor, data_movimento, observacao) VALUES (?, ?, ?, ?, ?, ?)",
      row
    );
  }
  console.log(`[cadastro] ${rows.length} lançamentos de exemplo inseridos (receitas e despesas).`);
}

function str(value, max) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  return text.slice(0, max);
}

function numId(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function money(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100) / 100;
}

function toDate(value) {
  const text = str(value, 32);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
}

function toDateTime(value) {
  if (!value) return null;
  const text = String(value).trim().replace("T", " ");
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(text)) return `${text}:00`;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(text)) return text;
  return null;
}

function fail(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  error.code = "VALIDATION";
  throw error;
}

export async function getOpcoes() {
  await ensureLancamentos();
  const [clientes, veiculos, funcionarios, combustiveis, bombas, fornecedores, abastecimentos, ocorrencias, estoque, receitas, despesas] = await Promise.all([
    query(`SELECT id, nome, perfil, telefone, DATE_FORMAT(data_cadastro, '%Y-%m-%d') AS data_cadastro
           FROM clientes ORDER BY id`),
    query(`SELECT v.id, v.cliente_id, v.placa, v.modelo, v.tipo, c.nome AS cliente_nome
           FROM veiculos v
           JOIN clientes c ON c.id = v.cliente_id
           ORDER BY v.placa`),
    query("SELECT id, nome, cargo, turno FROM funcionarios ORDER BY nome"),
    query("SELECT id, nome, preco_litro FROM combustiveis ORDER BY id"),
    query("SELECT id, numero, status FROM bombas ORDER BY numero"),
    query("SELECT id, nome FROM fornecedores ORDER BY nome"),
    query(`SELECT a.id, a.cliente_id, a.veiculo_id, a.bomba_id, a.combustivel_id, a.funcionario_id,
              DATE_FORMAT(a.data_hora, '%Y-%m-%dT%H:%i') AS data_hora,
              a.litros, a.preco_litro, a.valor_total, a.forma_pagamento, a.status,
              cl.nome AS cliente_nome, v.placa, c.nome AS combustivel,
              (SELECT at.tempo_fila FROM atendimentos at WHERE at.abastecimento_id = a.id ORDER BY at.id DESC LIMIT 1) AS tempo_fila,
              (SELECT at.tempo_atendimento FROM atendimentos at WHERE at.abastecimento_id = a.id ORDER BY at.id DESC LIMIT 1) AS tempo_atendimento
           FROM abastecimentos a
           JOIN clientes cl ON cl.id = a.cliente_id
           JOIN veiculos v ON v.id = a.veiculo_id
           JOIN combustiveis c ON c.id = a.combustivel_id
           ORDER BY a.data_hora DESC
           LIMIT 80`),
    query(`SELECT id, tipo, local, gravidade,
              DATE_FORMAT(data_hora, '%Y-%m-%dT%H:%i') AS data_hora,
              descricao, tempo_resposta, status
           FROM ocorrencias_seguranca
           ORDER BY data_hora DESC
           LIMIT 80`),
    query(`SELECT e.id, e.combustivel_id, e.fornecedor_id,
              DATE_FORMAT(e.data_movimento, '%Y-%m-%d') AS data_movimento,
              e.tipo, e.quantidade, e.observacao,
              c.nome AS combustivel, f.nome AS fornecedor
           FROM estoque_movimentos e
           JOIN combustiveis c ON c.id = e.combustivel_id
           LEFT JOIN fornecedores f ON f.id = e.fornecedor_id
           ORDER BY e.data_movimento DESC, e.id DESC
           LIMIT 80`),
    query(`SELECT id, tipo, descricao, categoria, valor,
              DATE_FORMAT(data_movimento, '%Y-%m-%d') AS data_movimento, observacao
           FROM lancamentos
           WHERE tipo = 'Receita'
           ORDER BY data_movimento DESC, id DESC
           LIMIT 80`),
    query(`SELECT id, tipo, descricao, categoria, valor,
              DATE_FORMAT(data_movimento, '%Y-%m-%d') AS data_movimento, observacao
           FROM lancamentos
           WHERE tipo = 'Despesa'
           ORDER BY data_movimento DESC, id DESC
           LIMIT 80`)
  ]);
  return {
    clientes,
    veiculos,
    funcionarios,
    combustiveis,
    bombas,
    fornecedores,
    abastecimentos,
    ocorrencias,
    estoque,
    receitas,
    despesas,
    categoriasReceita: CATEGORIAS_RECEITA,
    categoriasDespesa: CATEGORIAS_DESPESA
  };
}

export async function criarCliente(body) {
  const d = dadosCliente(body);
  const result = await query(
    "INSERT INTO clientes (nome, perfil, telefone, data_cadastro) VALUES (?, ?, ?, ?)",
    [d.nome, d.perfil, d.telefone, d.dataCadastro]
  );
  return { id: result.insertId, nome: d.nome, perfil: d.perfil, telefone: d.telefone, data_cadastro: d.dataCadastro };
}

export async function criarVeiculo(body) {
  const d = await dadosVeiculo(body);
  try {
    const result = await query(
      "INSERT INTO veiculos (cliente_id, placa, modelo, tipo) VALUES (?, ?, ?, ?)",
      [d.clienteId, d.placa, d.modelo, d.tipo]
    );
    return { id: result.insertId, cliente_id: d.clienteId, placa: d.placa, modelo: d.modelo, tipo: d.tipo };
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") fail("Já existe um veículo com esta placa.");
    throw error;
  }
}

export async function criarAbastecimento(body) {
  const d = await dadosAbastecimento(body);

  return withTransaction(async (conn) => {
    const [abast] = await conn.execute(
      `INSERT INTO abastecimentos
        (cliente_id, veiculo_id, bomba_id, combustivel_id, funcionario_id, data_hora, litros, preco_litro, valor_total, forma_pagamento, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [d.clienteId, d.veiculoId, d.bombaId, d.combustivelId, d.funcionarioId, d.dataHora, d.litros, d.preco, d.valorTotal, d.forma, d.status]
    );

    await conn.execute(
      `INSERT INTO atendimentos
        (abastecimento_id, bomba_id, funcionario_id, data_hora, tempo_fila, tempo_atendimento, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [abast.insertId, d.bombaId, d.funcionarioId, d.dataHora, d.tempoFila, d.tempoAtendimento, d.statusAtend]
    );

    return {
      id: abast.insertId,
      litros: d.litros,
      preco_litro: d.preco,
      valor_total: d.valorTotal,
      data_hora: d.dataHora,
      status: d.status
    };
  });
}

export async function criarOcorrencia(body) {
  const d = dadosOcorrencia(body);
  const result = await query(
    `INSERT INTO ocorrencias_seguranca
      (tipo, local, gravidade, data_hora, descricao, tempo_resposta, status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [d.tipo, d.local, d.gravidade, d.dataHora, d.descricao, d.tempo, d.status]
  );
  return { id: result.insertId, tipo: d.tipo, local: d.local, gravidade: d.gravidade, status: d.status };
}

export async function criarEstoque(body) {
  const d = dadosEstoque(body);
  const result = await query(
    `INSERT INTO estoque_movimentos
      (combustivel_id, fornecedor_id, data_movimento, tipo, quantidade, observacao)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [d.combustivelId, d.fornecedorId, d.dataMovimento, d.tipo, d.quantidade, d.observacao]
  );
  return { id: result.insertId, tipo: d.tipo, quantidade: d.quantidade, data_movimento: d.dataMovimento };
}

function fkFail(error, message) {
  if (error.code === "ER_ROW_IS_REFERENCED_2" || error.code === "ER_ROW_IS_REFERENCED") {
    fail(message);
  }
  throw error;
}

async function mustExist(table, id, label) {
  const rows = await query(`SELECT id FROM ${table} WHERE id = ?`, [id]);
  if (!rows.length) fail(`${label} não encontrado.`, 404);
}

function dadosCliente(body) {
  const nome = str(body.nome, 120);
  const perfil = str(body.perfil, 40);
  const telefone = str(body.telefone, 20);
  const dataCadastro = toDate(body.data_cadastro) || new Date().toISOString().slice(0, 10);
  const perfis = ["Pessoa Física", "Frota/Empresa", "Outros"];
  if (!nome) fail("Informe o nome do cliente.");
  if (!perfis.includes(perfil)) fail("Perfil inválido.");
  if (!telefone) fail("Informe o telefone.");
  return { nome, perfil, telefone, dataCadastro };
}

async function dadosVeiculo(body) {
  const clienteId = numId(body.cliente_id);
  const placa = str(body.placa, 10).toUpperCase().replace(/\s+/g, "");
  const modelo = str(body.modelo, 80);
  const tipo = str(body.tipo, 40);
  const tipos = ["Hatch", "Sedan", "SUV", "Pickup", "Van", "Caminhão", "Moto", "Outros"];
  if (!clienteId) fail("Selecione o cliente.");
  if (placa.length < 7) fail("Informe uma placa válida.");
  if (!modelo) fail("Informe o modelo.");
  if (!tipos.includes(tipo)) fail("Tipo de veículo inválido.");
  const clientes = await query("SELECT id FROM clientes WHERE id = ?", [clienteId]);
  if (!clientes.length) fail("Cliente não encontrado.");
  return { clienteId, placa, modelo, tipo };
}

async function dadosAbastecimento(body) {
  const clienteId = numId(body.cliente_id);
  const veiculoId = numId(body.veiculo_id);
  const bombaId = numId(body.bomba_id);
  const combustivelId = numId(body.combustivel_id);
  const funcionarioId = numId(body.funcionario_id);
  const litros = money(body.litros);
  const forma = str(body.forma_pagamento, 40);
  const status = str(body.status, 20) || "Concluído";
  const dataHora = toDateTime(body.data_hora) || new Date().toISOString().slice(0, 19).replace("T", " ");
  const tempoFila = Math.max(0, Number(body.tempo_fila) || 3);
  const tempoAtendimento = Math.max(1, Number(body.tempo_atendimento) || 5);
  const pagamentos = ["Cartão Crédito", "Cartão Débito", "PIX", "Dinheiro"];
  const statusAbast = ["Concluído", "Pendente", "Cancelado"];

  if (!clienteId || !veiculoId || !bombaId || !combustivelId || !funcionarioId) {
    fail("Preencha cliente, veículo, bomba, combustível e funcionário.");
  }
  if (!litros || litros <= 0) fail("Informe a quantidade de litros.");
  if (!pagamentos.includes(forma)) fail("Forma de pagamento inválida.");
  if (!statusAbast.includes(status)) fail("Status inválido.");

  const [veiculo] = await query("SELECT id, cliente_id FROM veiculos WHERE id = ?", [veiculoId]);
  if (!veiculo) fail("Veículo não encontrado.");
  if (Number(veiculo.cliente_id) !== clienteId) fail("O veículo não pertence ao cliente selecionado.");

  const [combustivel] = await query("SELECT id, preco_litro FROM combustiveis WHERE id = ?", [combustivelId]);
  if (!combustivel) fail("Combustível não encontrado.");

  const preco = Number(combustivel.preco_litro);
  const valorTotal = Math.round(litros * preco * 100) / 100;
  const statusAtend = status === "Cancelado" ? "Cancelado" : status === "Pendente" ? "Aguardando" : "Concluído";

  return {
    clienteId, veiculoId, bombaId, combustivelId, funcionarioId,
    litros, forma, status, dataHora, tempoFila, tempoAtendimento, preco, valorTotal, statusAtend
  };
}

function dadosOcorrencia(body) {
  const tipo = str(body.tipo, 80);
  const local = str(body.local, 80);
  const gravidade = str(body.gravidade, 20);
  const descricao = str(body.descricao, 500);
  const dataHora = toDateTime(body.data_hora) || new Date().toISOString().slice(0, 19).replace("T", " ");
  const tempo = Math.max(0, Number(body.tempo_resposta) || 0);
  const status = str(body.status, 20) || "Aberta";
  const gravidades = ["Baixa", "Média", "Alta", "Crítica"];
  const statusList = ["Aberta", "Em análise", "Resolvida"];
  if (!tipo) fail("Informe o tipo da ocorrência.");
  if (!local) fail("Informe o local.");
  if (!gravidades.includes(gravidade)) fail("Gravidade inválida.");
  if (!descricao) fail("Informe a descrição.");
  if (!statusList.includes(status)) fail("Status inválido.");
  return { tipo, local, gravidade, descricao, dataHora, tempo, status };
}

function dadosEstoque(body) {
  const combustivelId = numId(body.combustivel_id);
  const fornecedorId = body.tipo === "Saída" ? (numId(body.fornecedor_id) || null) : numId(body.fornecedor_id);
  const dataMovimento = toDate(body.data_movimento) || new Date().toISOString().slice(0, 10);
  const tipo = str(body.tipo, 10);
  const quantidade = money(body.quantidade);
  const observacao = str(body.observacao, 255) || null;
  if (!combustivelId) fail("Selecione o combustível.");
  if (!["Entrada", "Saída"].includes(tipo)) fail("Tipo de movimento inválido.");
  if (!quantidade || quantidade <= 0) fail("Informe a quantidade.");
  if (tipo === "Entrada" && !fornecedorId) fail("Selecione o fornecedor da entrada.");
  return { combustivelId, fornecedorId, dataMovimento, tipo, quantidade, observacao };
}

export async function atualizarCliente(id, body) {
  const clienteId = numId(id);
  if (!clienteId) fail("Cliente inválido.");
  await mustExist("clientes", clienteId, "Cliente");
  const d = dadosCliente(body);
  await query(
    "UPDATE clientes SET nome = ?, perfil = ?, telefone = ?, data_cadastro = ? WHERE id = ?",
    [d.nome, d.perfil, d.telefone, d.dataCadastro, clienteId]
  );
  return { id: clienteId, nome: d.nome, perfil: d.perfil, telefone: d.telefone, data_cadastro: d.dataCadastro };
}

export async function excluirCliente(id) {
  const clienteId = numId(id);
  if (!clienteId) fail("Cliente inválido.");
  await mustExist("clientes", clienteId, "Cliente");
  try {
    await query("DELETE FROM clientes WHERE id = ?", [clienteId]);
  } catch (error) {
    fkFail(error, "Não é possível excluir este cliente porque há veículos ou abastecimentos vinculados.");
  }
  return { id: clienteId };
}

export async function atualizarVeiculo(id, body) {
  const veiculoId = numId(id);
  if (!veiculoId) fail("Veículo inválido.");
  await mustExist("veiculos", veiculoId, "Veículo");
  const d = await dadosVeiculo(body);
  try {
    await query(
      "UPDATE veiculos SET cliente_id = ?, placa = ?, modelo = ?, tipo = ? WHERE id = ?",
      [d.clienteId, d.placa, d.modelo, d.tipo, veiculoId]
    );
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") fail("Já existe um veículo com esta placa.");
    throw error;
  }
  return { id: veiculoId, cliente_id: d.clienteId, placa: d.placa, modelo: d.modelo, tipo: d.tipo };
}

export async function excluirVeiculo(id) {
  const veiculoId = numId(id);
  if (!veiculoId) fail("Veículo inválido.");
  await mustExist("veiculos", veiculoId, "Veículo");
  try {
    await query("DELETE FROM veiculos WHERE id = ?", [veiculoId]);
  } catch (error) {
    fkFail(error, "Não é possível excluir este veículo porque há abastecimentos vinculados.");
  }
  return { id: veiculoId };
}

export async function atualizarAbastecimento(id, body) {
  const abastId = numId(id);
  if (!abastId) fail("Abastecimento inválido.");
  await mustExist("abastecimentos", abastId, "Abastecimento");
  const d = await dadosAbastecimento(body);

  return withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE abastecimentos
       SET cliente_id = ?, veiculo_id = ?, bomba_id = ?, combustivel_id = ?, funcionario_id = ?,
           data_hora = ?, litros = ?, preco_litro = ?, valor_total = ?, forma_pagamento = ?, status = ?
       WHERE id = ?`,
      [d.clienteId, d.veiculoId, d.bombaId, d.combustivelId, d.funcionarioId,
        d.dataHora, d.litros, d.preco, d.valorTotal, d.forma, d.status, abastId]
    );

    const [atends] = await conn.execute(
      "SELECT id FROM atendimentos WHERE abastecimento_id = ? ORDER BY id DESC LIMIT 1",
      [abastId]
    );

    if (atends.length) {
      await conn.execute(
        `UPDATE atendimentos
         SET bomba_id = ?, funcionario_id = ?, data_hora = ?, tempo_fila = ?, tempo_atendimento = ?, status = ?
         WHERE id = ?`,
        [d.bombaId, d.funcionarioId, d.dataHora, d.tempoFila, d.tempoAtendimento, d.statusAtend, atends[0].id]
      );
    } else {
      await conn.execute(
        `INSERT INTO atendimentos
          (abastecimento_id, bomba_id, funcionario_id, data_hora, tempo_fila, tempo_atendimento, status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [abastId, d.bombaId, d.funcionarioId, d.dataHora, d.tempoFila, d.tempoAtendimento, d.statusAtend]
      );
    }

    return {
      id: abastId,
      litros: d.litros,
      preco_litro: d.preco,
      valor_total: d.valorTotal,
      data_hora: d.dataHora,
      status: d.status
    };
  });
}

export async function excluirAbastecimento(id) {
  const abastId = numId(id);
  if (!abastId) fail("Abastecimento inválido.");
  await mustExist("abastecimentos", abastId, "Abastecimento");
  await query("DELETE FROM abastecimentos WHERE id = ?", [abastId]);
  return { id: abastId };
}

export async function atualizarOcorrencia(id, body) {
  const ocorrenciaId = numId(id);
  if (!ocorrenciaId) fail("Ocorrência inválida.");
  await mustExist("ocorrencias_seguranca", ocorrenciaId, "Ocorrência");
  const d = dadosOcorrencia(body);
  await query(
    `UPDATE ocorrencias_seguranca
     SET tipo = ?, local = ?, gravidade = ?, data_hora = ?, descricao = ?, tempo_resposta = ?, status = ?
     WHERE id = ?`,
    [d.tipo, d.local, d.gravidade, d.dataHora, d.descricao, d.tempo, d.status, ocorrenciaId]
  );
  return { id: ocorrenciaId, tipo: d.tipo, local: d.local, gravidade: d.gravidade, status: d.status };
}

export async function excluirOcorrencia(id) {
  const ocorrenciaId = numId(id);
  if (!ocorrenciaId) fail("Ocorrência inválida.");
  await mustExist("ocorrencias_seguranca", ocorrenciaId, "Ocorrência");
  await query("DELETE FROM ocorrencias_seguranca WHERE id = ?", [ocorrenciaId]);
  return { id: ocorrenciaId };
}

export async function atualizarEstoque(id, body) {
  const movimentoId = numId(id);
  if (!movimentoId) fail("Movimento inválido.");
  await mustExist("estoque_movimentos", movimentoId, "Movimento de estoque");
  const d = dadosEstoque(body);
  await query(
    `UPDATE estoque_movimentos
     SET combustivel_id = ?, fornecedor_id = ?, data_movimento = ?, tipo = ?, quantidade = ?, observacao = ?
     WHERE id = ?`,
    [d.combustivelId, d.fornecedorId, d.dataMovimento, d.tipo, d.quantidade, d.observacao, movimentoId]
  );
  return { id: movimentoId, tipo: d.tipo, quantidade: d.quantidade, data_movimento: d.dataMovimento };
}

export async function excluirEstoque(id) {
  const movimentoId = numId(id);
  if (!movimentoId) fail("Movimento inválido.");
  await mustExist("estoque_movimentos", movimentoId, "Movimento de estoque");
  await query("DELETE FROM estoque_movimentos WHERE id = ?", [movimentoId]);
  return { id: movimentoId };
}

function dadosLancamento(body, tipoFixo) {
  const tipo = tipoFixo || str(body.tipo, 20);
  const descricao = str(body.descricao, 160);
  const categoria = str(body.categoria, 80);
  const valor = money(body.valor);
  const dataMovimento = toDate(body.data_movimento) || new Date().toISOString().slice(0, 10);
  const observacao = str(body.observacao, 255) || null;
  const categorias = tipo === "Receita" ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA;
  if (!["Receita", "Despesa"].includes(tipo)) fail("Informe se é receita ou despesa.");
  if (!descricao) fail("Informe a descrição.");
  if (!categorias.includes(categoria)) fail("Categoria inválida.");
  if (!valor || valor <= 0) fail("Informe um valor maior que zero.");
  return { tipo, descricao, categoria, valor, dataMovimento, observacao };
}

export async function criarLancamento(body, tipoFixo) {
  await ensureLancamentos();
  const d = dadosLancamento(body, tipoFixo);
  const result = await query(
    `INSERT INTO lancamentos (tipo, descricao, categoria, valor, data_movimento, observacao)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [d.tipo, d.descricao, d.categoria, d.valor, d.dataMovimento, d.observacao]
  );
  return {
    id: result.insertId,
    tipo: d.tipo,
    descricao: d.descricao,
    categoria: d.categoria,
    valor: d.valor,
    data_movimento: d.dataMovimento
  };
}

export async function atualizarLancamento(id, body, tipoFixo) {
  await ensureLancamentos();
  const lancId = numId(id);
  if (!lancId) fail("Lançamento inválido.");
  await mustExist("lancamentos", lancId, "Lançamento");
  const d = dadosLancamento(body, tipoFixo);
  await query(
    `UPDATE lancamentos
     SET tipo = ?, descricao = ?, categoria = ?, valor = ?, data_movimento = ?, observacao = ?
     WHERE id = ?`,
    [d.tipo, d.descricao, d.categoria, d.valor, d.dataMovimento, d.observacao, lancId]
  );
  return {
    id: lancId,
    tipo: d.tipo,
    descricao: d.descricao,
    categoria: d.categoria,
    valor: d.valor,
    data_movimento: d.dataMovimento
  };
}

export async function excluirLancamento(id) {
  await ensureLancamentos();
  const lancId = numId(id);
  if (!lancId) fail("Lançamento inválido.");
  await mustExist("lancamentos", lancId, "Lançamento");
  await query("DELETE FROM lancamentos WHERE id = ?", [lancId]);
  return { id: lancId };
}
