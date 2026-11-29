import { query } from "../db.js";
import { ensureLancamentos } from "./cadastroService.js";

function num(v, fallback = 0) {
  if (v === null || v === undefined) return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function parseFilters(qs = {}) {
  const inicio = qs.inicio && String(qs.inicio).trim() ? String(qs.inicio).trim() : null;
  const fim = qs.fim && String(qs.fim).trim() ? String(qs.fim).trim() : null;
  const combustivel = qs.combustivel && String(qs.combustivel).trim() ? String(qs.combustivel).trim() : null;
  const bomba = qs.bomba !== undefined && qs.bomba !== "" && qs.bomba !== null
    ? Number(qs.bomba)
    : null;
  const perfil = qs.perfil && String(qs.perfil).trim() ? String(qs.perfil).trim() : null;

  return {
    inicio,
    fim,
    combustivel,
    bomba: Number.isFinite(bomba) ? bomba : null,
    perfil
  };
}

function abastWhere(filters, alias = "a") {
  const clauses = [`${alias}.status = 'Concluído'`];
  const params = [];

  if (filters.inicio) {
    clauses.push(`DATE(${alias}.data_hora) >= ?`);
    params.push(filters.inicio);
  }
  if (filters.fim) {
    clauses.push(`DATE(${alias}.data_hora) <= ?`);
    params.push(filters.fim);
  }
  if (filters.combustivel) {
    clauses.push("c.nome = ?");
    params.push(filters.combustivel);
  }
  if (filters.bomba) {
    clauses.push("b.numero = ?");
    params.push(filters.bomba);
  }
  if (filters.perfil) {
    clauses.push("cl.perfil = ?");
    params.push(filters.perfil);
  }

  return { sql: clauses.join(" AND "), params };
}

function ocorWhere(filters, alias = "o") {
  const clauses = ["1=1"];
  const params = [];
  if (filters.inicio) {
    clauses.push(`DATE(${alias}.data_hora) >= ?`);
    params.push(filters.inicio);
  }
  if (filters.fim) {
    clauses.push(`DATE(${alias}.data_hora) <= ?`);
    params.push(filters.fim);
  }
  if (filters.bomba) {
    clauses.push(`${alias}.local = ?`);
    params.push(`Pista ${filters.bomba}`);
  }
  return { sql: clauses.join(" AND "), params };
}

function joinsAbast() {
  return `
    FROM abastecimentos a
    JOIN combustiveis c ON c.id = a.combustivel_id
    JOIN bombas b ON b.id = a.bomba_id
    JOIN clientes cl ON cl.id = a.cliente_id
  `;
}

function maxItem(rows, key) {
  if (!rows?.length) return null;
  return rows.reduce((best, row) => (num(row[key]) > num(best?.[key]) ? row : best), rows[0]);
}

function minItem(rows, key) {
  if (!rows?.length) return null;
  return rows.reduce((best, row) => (num(row[key]) < num(best?.[key]) ? row : best), rows[0]);
}

function buildInsights(parts) {
  const insights = [];
  const { fluxoHora, pagamento, combustivelFat, estoque, bombas, ocorrenciasTipo, fornecedores, vendasDia } = parts;

  const picoHora = maxItem(fluxoHora, "veiculos");
  if (picoHora) {
    insights.push(`Maior volume de veículos ocorre às ${String(picoHora.hora).padStart(2, "0")}h (${Number(picoHora.veiculos).toLocaleString("pt-BR")} atendimentos).`);
  }

  const topPag = maxItem(pagamento, "faturamento");
  if (topPag) {
    insights.push(`${topPag.forma_pagamento} representa a principal forma de pagamento.`);
  }

  const topFuel = maxItem(combustivelFat, "litros");
  if (topFuel) {
    insights.push(`${topFuel.combustivel} é o combustível com maior volume vendido (${Number(topFuel.litros).toLocaleString("pt-BR")} L).`);
  }

  const critico = (estoque || []).find((e) => e.status === "CRÍTICO");
  const atencao = (estoque || []).find((e) => e.status === "ATENÇÃO");
  if (critico) {
    insights.push(`${critico.combustivel} está abaixo do estoque mínimo (${Number(critico.estoque_atual).toLocaleString("pt-BR")} L / mínimo ${Number(critico.estoque_minimo).toLocaleString("pt-BR")} L).`);
  } else if (atencao) {
    insights.push(`${atencao.combustivel} exige atenção: restam cerca de ${atencao.dias_estoque} dias de estoque.`);
  }

  const topBomba = maxItem(bombas, "abastecimentos");
  if (topBomba) {
    insights.push(`A bomba ${topBomba.bomba} concentra o maior movimento (${Number(topBomba.abastecimentos).toLocaleString("pt-BR")} abastecimentos).`);
  }

  const topOcor = maxItem(ocorrenciasTipo, "total");
  if (topOcor) {
    insights.push(`O tipo de ocorrência mais frequente é "${topOcor.tipo}".`);
  }

  const rapido = minItem(fornecedores, "prazo_medio_dias");
  if (rapido) {
    insights.push(`${rapido.nome} possui o menor prazo médio de entrega (${rapido.prazo_medio_dias} dias).`);
  }

  const topDia = maxItem(vendasDia, "faturamento");
  if (topDia) {
    insights.push(`O maior dia de faturamento no período foi ${topDia.data}.`);
  }

  return insights.slice(0, 8);
}

export async function getMeta() {
  const [combustiveis, bombas, perfis] = await Promise.all([
    query("SELECT id, nome FROM combustiveis ORDER BY id"),
    query("SELECT id, numero, status FROM bombas ORDER BY numero"),
    query("SELECT DISTINCT perfil FROM clientes ORDER BY perfil")
  ]);
  return {
    combustiveis,
    bombas,
    perfis: perfis.map((p) => p.perfil)
  };
}

export async function getOverview(filters) {
  const w = abastWhere(filters);
  const ow = ocorWhere(filters);

  const [
    kpiRows,
    faturamentoMensal,
    abastecimentosDiarios,
    fluxoHorario,
    atendimentosStatus,
    ocorrenciasGravidade,
    estoque,
    pagamento,
    combustivelFat,
    bombas,
    ocorrenciasTipo,
    fornecedores
  ] = await Promise.all([
    query(
      `SELECT
         COALESCE(SUM(a.valor_total), 0) AS faturamento,
         COALESCE(SUM(a.litros), 0) AS litros,
         COUNT(*) AS abastecimentos,
         COALESCE(AVG(a.valor_total), 0) AS ticket_medio
       ${joinsAbast()}
       WHERE ${w.sql}`,
      w.params
    ),
    query(
      `SELECT DATE_FORMAT(a.data_hora, '%Y-%m') AS mes,
              ROUND(SUM(a.valor_total), 2) AS faturamento,
              ROUND(SUM(a.litros), 2) AS litros,
              COUNT(*) AS abastecimentos
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY DATE_FORMAT(a.data_hora, '%Y-%m')
       ORDER BY mes`,
      w.params
    ),
    query(
      `SELECT DATE(a.data_hora) AS data,
              COUNT(*) AS quantidade,
              ROUND(SUM(a.valor_total), 2) AS faturamento
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY DATE(a.data_hora)
       ORDER BY data`,
      w.params
    ),
    query(
      `SELECT HOUR(a.data_hora) AS hora,
              COUNT(*) AS veiculos
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY HOUR(a.data_hora)
       ORDER BY hora`,
      w.params
    ),
    query(
      `SELECT at.status, COUNT(*) AS total
       FROM atendimentos at
       JOIN abastecimentos a ON a.id = at.abastecimento_id
       JOIN combustiveis c ON c.id = a.combustivel_id
       JOIN bombas b ON b.id = a.bomba_id
       JOIN clientes cl ON cl.id = a.cliente_id
       WHERE ${w.sql.replace("a.status = 'Concluído'", "1=1")}
       GROUP BY at.status
       ORDER BY total DESC`,
      w.params
    ),
    query(
      `SELECT gravidade, COUNT(*) AS total
       FROM ocorrencias_seguranca o
       WHERE ${ow.sql}
       GROUP BY gravidade`,
      ow.params
    ),
    query(
      `SELECT combustivel, estoque_atual, estoque_minimo, consumo_dia, dias_estoque, status, recomendacao
       FROM vw_alerta_estoque
       ORDER BY FIELD(status, 'CRÍTICO', 'ATENÇÃO', 'NORMAL'), combustivel`
    ),
    query(
      `SELECT a.forma_pagamento, COUNT(*) AS abastecimentos, ROUND(SUM(a.valor_total), 2) AS faturamento
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY a.forma_pagamento
       ORDER BY faturamento DESC`,
      w.params
    ),
    query(
      `SELECT c.nome AS combustivel, ROUND(SUM(a.litros), 2) AS litros, ROUND(SUM(a.valor_total), 2) AS faturamento
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY c.nome
       ORDER BY litros DESC`,
      w.params
    ),
    query(
      `SELECT b.numero AS bomba, COUNT(*) AS abastecimentos
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY b.numero
       ORDER BY abastecimentos DESC`,
      w.params
    ),
    query(
      `SELECT tipo, COUNT(*) AS total
       FROM ocorrencias_seguranca o
       WHERE ${ow.sql}
       GROUP BY tipo
       ORDER BY total DESC`,
      ow.params
    ),
    query("SELECT nome, prazo_medio_dias FROM vw_fornecedores ORDER BY prazo_medio_dias")
  ]);

  const kpi = kpiRows[0] || {};
  const ocorCount = await query(
    `SELECT COUNT(*) AS total FROM ocorrencias_seguranca o WHERE ${ow.sql}`,
    ow.params
  );

  const estoqueDisponivel = estoque.reduce((s, e) => s + num(e.estoque_atual), 0);
  const alertas = estoque
    .filter((e) => e.status !== "NORMAL")
    .map((e) => ({
      nivel: e.status === "CRÍTICO" ? "critico" : "atencao",
      titulo: e.status === "CRÍTICO" ? "ESTOQUE CRÍTICO" : "ESTOQUE EM ATENÇÃO",
      combustivel: e.combustivel,
      estoqueAtual: num(e.estoque_atual),
      estoqueMinimo: num(e.estoque_minimo),
      mensagem: e.recomendacao
    }));

  return {
    kpis: {
      faturamento: num(kpi.faturamento),
      litros: num(kpi.litros),
      abastecimentos: num(kpi.abastecimentos),
      ticketMedio: num(kpi.ticket_medio),
      ocorrencias: num(ocorCount[0]?.total),
      estoqueDisponivel
    },
    charts: {
      faturamentoMensal,
      abastecimentosDiarios,
      fluxoHorario,
      atendimentosStatus,
      ocorrenciasGravidade,
      estoque,
      combustivelFat
    },
    insights: buildInsights({
      fluxoHora: fluxoHorario,
      pagamento,
      combustivelFat,
      estoque,
      bombas,
      ocorrenciasTipo,
      fornecedores,
      vendasDia: abastecimentosDiarios
    }),
    alertas
  };
}

export async function getCustomers(filters) {
  const w = abastWhere(filters);

  const [kpis, porPerfil, topClientes, porCombustivel, pagamento, desempenhoPerfil, recorrentes] = await Promise.all([
    query(
      `SELECT
         COUNT(DISTINCT a.cliente_id) AS clientes_ativos,
         COALESCE(AVG(a.valor_total), 0) AS ticket_medio,
         COALESCE(SUM(a.litros), 0) AS litros,
         COALESCE(SUM(a.valor_total), 0) AS faturamento
       ${joinsAbast()}
       WHERE ${w.sql}`,
      w.params
    ),
    query(
      `SELECT cl.perfil, COUNT(DISTINCT cl.id) AS total
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY cl.perfil`,
      w.params
    ),
    query(
      `SELECT cl.nome, cl.perfil, COUNT(*) AS abastecimentos,
              ROUND(SUM(a.litros), 2) AS litros,
              ROUND(SUM(a.valor_total), 2) AS faturamento
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY cl.id, cl.nome, cl.perfil
       ORDER BY faturamento DESC
       LIMIT 10`,
      w.params
    ),
    query(
      `SELECT c.nome AS combustivel,
              ROUND(SUM(a.litros), 2) AS litros,
              ROUND(SUM(a.valor_total), 2) AS faturamento
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY c.nome
       ORDER BY faturamento DESC`,
      w.params
    ),
    query(
      `SELECT a.forma_pagamento AS name, COUNT(*) AS value, ROUND(SUM(a.valor_total), 2) AS faturamento
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY a.forma_pagamento`,
      w.params
    ),
    query(
      `SELECT cl.perfil,
              COUNT(DISTINCT cl.id) AS clientes,
              COUNT(*) AS abastecimentos,
              ROUND(SUM(a.litros), 2) AS litros,
              ROUND(SUM(a.valor_total), 2) AS faturamento,
              ROUND(AVG(a.valor_total), 2) AS ticket_medio
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY cl.perfil
       ORDER BY faturamento DESC`,
      w.params
    ),
    query(
      `SELECT
         SUM(CASE WHEN qtd >= 2 THEN 1 ELSE 0 END) AS recorrentes,
         SUM(CASE WHEN qtd = 1 THEN 1 ELSE 0 END) AS unicos
       FROM (
         SELECT a.cliente_id, COUNT(*) AS qtd
         ${joinsAbast()}
         WHERE ${w.sql}
         GROUP BY a.cliente_id
       ) t`,
      w.params
    )
  ]);

  const novosParams = [];
  let novosSql = "SELECT COUNT(*) AS total FROM clientes WHERE 1=1";
  if (filters.inicio) {
    novosSql += " AND data_cadastro >= ?";
    novosParams.push(filters.inicio);
  }
  if (filters.fim) {
    novosSql += " AND data_cadastro <= ?";
    novosParams.push(filters.fim);
  }
  if (filters.perfil) {
    novosSql += " AND perfil = ?";
    novosParams.push(filters.perfil);
  }
  const novos = await query(novosSql, novosParams);

  const k = kpis[0] || {};
  const rec = recorrentes[0] || {};

  return {
    kpis: {
      clientesAtivos: num(k.clientes_ativos),
      clientesRecorrentes: num(rec.recorrentes),
      novosClientes: num(novos[0]?.total),
      ticketMedio: num(k.ticket_medio),
      litros: num(k.litros),
      faturamento: num(k.faturamento)
    },
    charts: {
      porPerfil,
      recorrentes: [
        { name: "Recorrentes", value: num(rec.recorrentes) },
        { name: "Única compra", value: num(rec.unicos) }
      ],
      topClientes,
      faturamentoCombustivel: porCombustivel,
      litrosCombustivel: porCombustivel,
      pagamento
    },
    tabela: desempenhoPerfil,
    insights: buildInsights({
      fluxoHora: [],
      pagamento: pagamento.map((p) => ({ forma_pagamento: p.name, faturamento: p.faturamento })),
      combustivelFat: porCombustivel,
      estoque: [],
      bombas: [],
      ocorrenciasTipo: [],
      fornecedores: [],
      vendasDia: []
    })
  };
}

export async function getTraffic(filters) {
  const w = abastWhere(filters);

  const [kpis, porHora, porDia, porPeriodo, porBomba, heatmap] = await Promise.all([
    query(
      `SELECT
         COUNT(DISTINCT a.veiculo_id) AS veiculos,
         COUNT(*) AS abastecimentos,
         COALESCE(AVG(at.tempo_atendimento), 0) AS tempo_atendimento,
         COALESCE(AVG(at.tempo_fila), 0) AS tempo_fila
       ${joinsAbast()}
       LEFT JOIN atendimentos at ON at.abastecimento_id = a.id
       WHERE ${w.sql}`,
      w.params
    ),
    query(
      `SELECT HOUR(a.data_hora) AS hora, COUNT(*) AS veiculos
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY HOUR(a.data_hora)
       ORDER BY hora`,
      w.params
    ),
    query(
      `SELECT ELT(DAYOFWEEK(a.data_hora), 'Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb') AS dia,
              DAYOFWEEK(a.data_hora) AS dia_numero,
              COUNT(*) AS veiculos
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY DAYOFWEEK(a.data_hora), ELT(DAYOFWEEK(a.data_hora), 'Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb')
       ORDER BY dia_numero`,
      w.params
    ),
    query(
      `SELECT
         CASE
           WHEN HOUR(a.data_hora) BETWEEN 0 AND 5 THEN 'Madrugada'
           WHEN HOUR(a.data_hora) BETWEEN 6 AND 11 THEN 'Manhã'
           WHEN HOUR(a.data_hora) BETWEEN 12 AND 17 THEN 'Tarde'
           ELSE 'Noite'
         END AS periodo,
         COUNT(*) AS veiculos
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY CASE
           WHEN HOUR(a.data_hora) BETWEEN 0 AND 5 THEN 'Madrugada'
           WHEN HOUR(a.data_hora) BETWEEN 6 AND 11 THEN 'Manhã'
           WHEN HOUR(a.data_hora) BETWEEN 12 AND 17 THEN 'Tarde'
           ELSE 'Noite'
         END`,
      w.params
    ),
    query(
      `SELECT b.numero AS bomba,
              COUNT(*) AS atendimentos,
              ROUND(SUM(a.valor_total), 2) AS faturamento,
              ROUND(AVG(at.tempo_atendimento), 1) AS tempo_medio,
              ROUND(AVG(at.tempo_fila), 1) AS tempo_fila
       ${joinsAbast()}
       LEFT JOIN atendimentos at ON at.abastecimento_id = a.id
       WHERE ${w.sql}
       GROUP BY b.numero
       ORDER BY b.numero`,
      w.params
    ),
    query(
      `SELECT
         DAYOFWEEK(a.data_hora) AS dia_numero,
         ELT(DAYOFWEEK(a.data_hora), 'Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado') AS dia,
         CASE
           WHEN HOUR(a.data_hora) BETWEEN 0 AND 5 THEN 'Madrugada'
           WHEN HOUR(a.data_hora) BETWEEN 6 AND 11 THEN 'Manhã'
           WHEN HOUR(a.data_hora) BETWEEN 12 AND 17 THEN 'Tarde'
           ELSE 'Noite'
         END AS periodo,
         COUNT(*) AS volume
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY DAYOFWEEK(a.data_hora),
                ELT(DAYOFWEEK(a.data_hora), 'Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'),
                CASE
                  WHEN HOUR(a.data_hora) BETWEEN 0 AND 5 THEN 'Madrugada'
                  WHEN HOUR(a.data_hora) BETWEEN 6 AND 11 THEN 'Manhã'
                  WHEN HOUR(a.data_hora) BETWEEN 12 AND 17 THEN 'Tarde'
                  ELSE 'Noite'
                END`,
      w.params
    )
  ]);

  const pico = maxItem(porHora, "veiculos");
  const k = kpis[0] || {};

  return {
    kpis: {
      totalVeiculos: num(k.veiculos),
      picoFluxo: pico ? `${String(pico.hora).padStart(2, "0")}h` : "—",
      picoVolume: pico ? num(pico.veiculos) : 0,
      tempoMedioAtendimento: num(k.tempo_atendimento),
      tempoMedioFila: num(k.tempo_fila)
    },
    charts: {
      porHora,
      porDia,
      porPeriodo,
      porBomba,
      heatmap
    },
    insights: buildInsights({
      fluxoHora: porHora,
      pagamento: [],
      combustivelFat: [],
      estoque: [],
      bombas: porBomba.map((b) => ({ bomba: b.bomba, abastecimentos: b.atendimentos })),
      ocorrenciasTipo: [],
      fornecedores: [],
      vendasDia: []
    })
  };
}

export async function getSecurity(filters) {
  const ow = ocorWhere(filters);

  const [kpis, porTipo, porLocal, porGravidade, porHorario, porTipoTempo, tabela] = await Promise.all([
    query(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN gravidade = 'Crítica' THEN 1 ELSE 0 END) AS criticas,
         COALESCE(AVG(tempo_resposta), 0) AS tempo_medio,
         SUM(CASE WHEN status = 'Resolvida' THEN 1 ELSE 0 END) AS resolvidas,
         SUM(CASE WHEN status = 'Aberta' THEN 1 ELSE 0 END) AS abertas
       FROM ocorrencias_seguranca o
       WHERE ${ow.sql}`,
      ow.params
    ),
    query(
      `SELECT tipo, COUNT(*) AS total
       FROM ocorrencias_seguranca o
       WHERE ${ow.sql}
       GROUP BY tipo
       ORDER BY total DESC`,
      ow.params
    ),
    query(
      `SELECT local, COUNT(*) AS total
       FROM ocorrencias_seguranca o
       WHERE ${ow.sql}
       GROUP BY local
       ORDER BY total DESC`,
      ow.params
    ),
    query(
      `SELECT gravidade, COUNT(*) AS total
       FROM ocorrencias_seguranca o
       WHERE ${ow.sql}
       GROUP BY gravidade`,
      ow.params
    ),
    query(
      `SELECT HOUR(data_hora) AS hora, COUNT(*) AS total
       FROM ocorrencias_seguranca o
       WHERE ${ow.sql}
       GROUP BY HOUR(data_hora)
       ORDER BY hora`,
      ow.params
    ),
    query(
      `SELECT tipo, ROUND(AVG(tempo_resposta), 1) AS tempo_medio
       FROM ocorrencias_seguranca o
       WHERE ${ow.sql}
       GROUP BY tipo
       ORDER BY tempo_medio DESC`,
      ow.params
    ),
    query(
      `SELECT data_hora, tipo, local, gravidade, tempo_resposta, status
       FROM ocorrencias_seguranca o
       WHERE ${ow.sql}
       ORDER BY data_hora DESC
       LIMIT 80`,
      ow.params
    )
  ]);

  const k = kpis[0] || {};
  return {
    kpis: {
      total: num(k.total),
      criticas: num(k.criticas),
      tempoMedioResposta: num(k.tempo_medio),
      resolvidas: num(k.resolvidas),
      abertas: num(k.abertas)
    },
    charts: {
      porTipo,
      porLocal,
      porGravidade,
      porHorario,
      porTipoTempo
    },
    tabela,
    insights: buildInsights({
      fluxoHora: [],
      pagamento: [],
      combustivelFat: [],
      estoque: [],
      bombas: [],
      ocorrenciasTipo: porTipo,
      fornecedores: [],
      vendasDia: []
    })
  };
}

export async function getLogistics(filters) {
  const w = abastWhere(filters);
  const movClauses = ["1=1"];
  const movParams = [];
  if (filters.inicio) {
    movClauses.push("e.data_movimento >= ?");
    movParams.push(filters.inicio);
  }
  if (filters.fim) {
    movClauses.push("e.data_movimento <= ?");
    movParams.push(filters.fim);
  }
  if (filters.combustivel) {
    movClauses.push("c.nome = ?");
    movParams.push(filters.combustivel);
  }

  const [estoque, kpisMov, entradasSaidas, consumoDiario, consumoMensal, fornecedores] = await Promise.all([
    query(
      `SELECT combustivel, estoque_atual, estoque_minimo, consumo_dia, dias_estoque, status, recomendacao
       FROM vw_alerta_estoque
       ${filters.combustivel ? "WHERE combustivel = ?" : ""}
       ORDER BY FIELD(status, 'CRÍTICO', 'ATENÇÃO', 'NORMAL'), combustivel`,
      filters.combustivel ? [filters.combustivel] : []
    ),
    query(
      `SELECT
         SUM(CASE WHEN e.tipo = 'Entrada' THEN e.quantidade ELSE 0 END) AS entradas,
         SUM(CASE WHEN e.tipo = 'Saída' THEN e.quantidade ELSE 0 END) AS saidas
       FROM estoque_movimentos e
       JOIN combustiveis c ON c.id = e.combustivel_id
       WHERE ${movClauses.join(" AND ")}`,
      movParams
    ),
    query(
      `SELECT c.nome AS combustivel,
              SUM(CASE WHEN e.tipo = 'Entrada' THEN e.quantidade ELSE 0 END) AS entradas,
              SUM(CASE WHEN e.tipo = 'Saída' THEN e.quantidade ELSE 0 END) AS saidas
       FROM combustiveis c
       LEFT JOIN estoque_movimentos e ON e.combustivel_id = c.id
         ${filters.inicio ? "AND e.data_movimento >= ?" : ""}
         ${filters.fim ? "AND e.data_movimento <= ?" : ""}
       ${filters.combustivel ? "WHERE c.nome = ?" : ""}
       GROUP BY c.nome
       ORDER BY c.nome`,
      [
        ...(filters.inicio ? [filters.inicio] : []),
        ...(filters.fim ? [filters.fim] : []),
        ...(filters.combustivel ? [filters.combustivel] : [])
      ]
    ),
    query(
      `SELECT DATE(a.data_hora) AS data, ROUND(SUM(a.litros), 2) AS consumo
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY DATE(a.data_hora)
       ORDER BY data`,
      w.params
    ),
    query(
      `SELECT DATE_FORMAT(a.data_hora, '%Y-%m') AS mes,
              c.nome AS combustivel,
              ROUND(SUM(a.litros), 2) AS consumo
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY mes, c.nome
       ORDER BY mes, c.nome`,
      w.params
    ),
    query("SELECT nome, prazo_medio_dias, entregas, volume_entregue FROM vw_fornecedores ORDER BY prazo_medio_dias")
  ]);

  const estoqueAtual = estoque.reduce((s, e) => s + num(e.estoque_atual), 0);
  const consumoDia = estoque.reduce((s, e) => s + num(e.consumo_dia), 0);
  const dias = consumoDia > 0 ? estoqueAtual / consumoDia : 0;
  const criticos = estoque.filter((e) => e.status === "CRÍTICO").length;
  const mov = kpisMov[0] || {};

  const alertas = estoque
    .filter((e) => e.status !== "NORMAL")
    .map((e) => ({
      nivel: e.status === "CRÍTICO" ? "critico" : "atencao",
      titulo: e.status === "CRÍTICO" ? "ESTOQUE CRÍTICO" : "ESTOQUE EM ATENÇÃO",
      combustivel: e.combustivel,
      estoqueAtual: num(e.estoque_atual),
      estoqueMinimo: num(e.estoque_minimo),
      mensagem: e.recomendacao
    }));

  return {
    kpis: {
      estoqueAtual,
      consumoMedioDiario: consumoDia,
      diasEstoque: dias,
      entradas: num(mov.entradas),
      saidas: num(mov.saidas),
      produtosCriticos: criticos
    },
    charts: {
      estoque,
      entradasSaidas,
      consumoDiario,
      consumoMensal,
      fornecedores
    },
    tabela: estoque,
    alertas,
    insights: buildInsights({
      fluxoHora: [],
      pagamento: [],
      combustivelFat: [],
      estoque,
      bombas: [],
      ocorrenciasTipo: [],
      fornecedores,
      vendasDia: []
    })
  };
}

function lancWhere(filters, alias = "l") {
  const clauses = ["1=1"];
  const params = [];
  if (filters.inicio) {
    clauses.push(`${alias}.data_movimento >= ?`);
    params.push(filters.inicio);
  }
  if (filters.fim) {
    clauses.push(`${alias}.data_movimento <= ?`);
    params.push(filters.fim);
  }
  return { sql: clauses.join(" AND "), params };
}

export async function getFaturamento(filters) {
  await ensureLancamentos();
  const w = abastWhere(filters);
  const lw = lancWhere(filters);

  const [abastTotal, abastDia, lancamentos, lancDia] = await Promise.all([
    query(
      `SELECT COALESCE(SUM(a.valor_total), 0) AS valor, COUNT(*) AS qtd
       ${joinsAbast()}
       WHERE ${w.sql}`,
      w.params
    ),
    query(
      `SELECT DATE(a.data_hora) AS dia,
              DATE_FORMAT(a.data_hora, '%Y-%m') AS mes,
              ROUND(SUM(a.valor_total), 2) AS valor
       ${joinsAbast()}
       WHERE ${w.sql}
       GROUP BY DATE(a.data_hora), DATE_FORMAT(a.data_hora, '%Y-%m')
       ORDER BY dia`,
      w.params
    ),
    query(
      `SELECT id, tipo, descricao, categoria, valor,
              DATE_FORMAT(data_movimento, '%Y-%m-%d') AS data,
              observacao
       FROM lancamentos l
       WHERE ${lw.sql}
       ORDER BY data_movimento DESC, id DESC
       LIMIT 120`,
      lw.params
    ),
    query(
      `SELECT DATE_FORMAT(data_movimento, '%Y-%m-%d') AS dia,
              DATE_FORMAT(data_movimento, '%Y-%m') AS mes,
              tipo, categoria, ROUND(SUM(valor), 2) AS valor
       FROM lancamentos l
       WHERE ${lw.sql}
       GROUP BY DATE_FORMAT(data_movimento, '%Y-%m-%d'), DATE_FORMAT(data_movimento, '%Y-%m'), tipo, categoria
       ORDER BY dia`,
      lw.params
    )
  ]);

  const fatos = [
    ...abastDia.map((row) => ({
      dia: row.dia,
      mes: row.mes,
      tipo: "Receita",
      categoria: "Abastecimento",
      origem: "Vendas",
      valor: num(row.valor)
    })),
    ...lancDia.map((row) => ({
      dia: row.dia,
      mes: row.mes,
      tipo: row.tipo,
      categoria: row.categoria,
      origem: "Lançamento",
      valor: num(row.valor)
    }))
  ];

  const receitasVendas = num(abastTotal[0]?.valor);
  const receitasExtras = fatos
    .filter((f) => f.tipo === "Receita" && f.origem === "Lançamento")
    .reduce((s, f) => s + f.valor, 0);
  const receitas = receitasVendas + receitasExtras;
  const despesas = fatos.filter((f) => f.tipo === "Despesa").reduce((s, f) => s + f.valor, 0);
  const lucro = Math.round((receitas - despesas) * 100) / 100;
  const margem = receitas > 0 ? Math.round((lucro / receitas) * 1000) / 10 : 0;

  const meses = [...new Set(fatos.map((f) => f.mes))].sort();
  const mensal = meses.map((mes) => {
    const rec = fatos.filter((f) => f.mes === mes && f.tipo === "Receita").reduce((s, f) => s + f.valor, 0);
    const desp = fatos.filter((f) => f.mes === mes && f.tipo === "Despesa").reduce((s, f) => s + f.valor, 0);
    return {
      mes,
      receitas: Math.round(rec * 100) / 100,
      despesas: Math.round(desp * 100) / 100,
      lucro: Math.round((rec - desp) * 100) / 100
    };
  });

  function byCategoria(tipo) {
    const map = new Map();
    fatos.filter((f) => f.tipo === tipo).forEach((f) => {
      map.set(f.categoria, (map.get(f.categoria) || 0) + f.valor);
    });
    return [...map.entries()]
      .map(([categoria, valor]) => ({ categoria, valor: Math.round(valor * 100) / 100 }))
      .sort((a, b) => b.valor - a.valor);
  }

  const porOrigem = [
    { origem: "Vendas (abastecimento)", valor: receitasVendas },
    { origem: "Receitas extras", valor: receitasExtras },
    { origem: "Despesas", valor: despesas }
  ].filter((r) => r.valor > 0);

  const topDespesa = byCategoria("Despesa")[0];
  const melhorMes = mensal.reduce((best, row) => (row.lucro > (best?.lucro || -Infinity) ? row : best), null);
  const insights = [];
  insights.push(`O período gerou ${lucro >= 0 ? "lucro" : "prejuízo"} de ${Math.abs(lucro).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} (margem ${margem}%).`);
  if (topDespesa) {
    insights.push(`A maior saída foi ${topDespesa.categoria} (${topDespesa.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}).`);
  }
  if (melhorMes) {
    insights.push(`O melhor mês foi ${melhorMes.mes} com lucro de ${melhorMes.lucro.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}.`);
  }
  insights.push(`Abastecimentos concluídos entram automaticamente como receita. Use o cadastro para lançar despesas e receitas extras.`);

  return {
    kpis: {
      receitas,
      receitasVendas,
      receitasExtras,
      despesas,
      lucro,
      margem,
      abastecimentos: num(abastTotal[0]?.qtd)
    },
    fatos,
    charts: {
      mensal,
      receitasCategoria: byCategoria("Receita"),
      despesasCategoria: byCategoria("Despesa"),
      origem: porOrigem
    },
    extrato: [
      ...abastDia.map((row) => ({
        id: `abast-${row.dia}`,
        data: row.dia,
        tipo: "Receita",
        categoria: "Abastecimento",
        descricao: `Vendas de combustível`,
        origem: "Vendas",
        valor: num(row.valor)
      })),
      ...lancamentos.map((row) => ({
        ...row,
        origem: "Lançamento"
      }))
    ].sort((a, b) => String(b.data).localeCompare(String(a.data))).slice(0, 80),
    insights
  };
}
