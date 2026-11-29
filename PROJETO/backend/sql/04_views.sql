-- Posto Inteligente — views analíticas (cálculos reais, sem números fixos)
USE posto_inteligente;

DROP VIEW IF EXISTS vw_tempo_resposta;
DROP VIEW IF EXISTS vw_ocorrencias_horario;
DROP VIEW IF EXISTS vw_ocorrencias_gravidade;
DROP VIEW IF EXISTS vw_ocorrencias_local;
DROP VIEW IF EXISTS vw_ocorrencias_tipo;
DROP VIEW IF EXISTS vw_fornecedores;
DROP VIEW IF EXISTS vw_alerta_estoque;
DROP VIEW IF EXISTS vw_consumo_mensal;
DROP VIEW IF EXISTS vw_consumo_diario;
DROP VIEW IF EXISTS vw_estoque_atual;
DROP VIEW IF EXISTS vw_desempenho_bombas;
DROP VIEW IF EXISTS vw_fluxo_periodo;
DROP VIEW IF EXISTS vw_fluxo_dia_semana;
DROP VIEW IF EXISTS vw_fluxo_horario;
DROP VIEW IF EXISTS vw_desempenho_perfil;
DROP VIEW IF EXISTS vw_formas_pagamento;
DROP VIEW IF EXISTS vw_top_clientes;
DROP VIEW IF EXISTS vw_clientes;
DROP VIEW IF EXISTS vw_vendas_combustivel;
DROP VIEW IF EXISTS vw_vendas_mensais;
DROP VIEW IF EXISTS vw_vendas_diarias;

CREATE VIEW vw_vendas_diarias AS
SELECT
  DATE(a.data_hora) AS data,
  a.combustivel_id,
  c.nome AS combustivel,
  a.bomba_id,
  b.numero AS bomba,
  cl.perfil,
  COUNT(*) AS abastecimentos,
  ROUND(SUM(a.litros), 2) AS litros,
  ROUND(SUM(a.valor_total), 2) AS faturamento
FROM abastecimentos a
JOIN combustiveis c ON c.id = a.combustivel_id
JOIN bombas b ON b.id = a.bomba_id
JOIN clientes cl ON cl.id = a.cliente_id
WHERE a.status = 'Concluído'
GROUP BY DATE(a.data_hora), a.combustivel_id, c.nome, a.bomba_id, b.numero, cl.perfil;

CREATE VIEW vw_vendas_mensais AS
SELECT
  DATE_FORMAT(a.data_hora, '%Y-%m') AS mes,
  YEAR(a.data_hora) AS ano,
  MONTH(a.data_hora) AS mes_numero,
  a.combustivel_id,
  c.nome AS combustivel,
  a.bomba_id,
  b.numero AS bomba,
  cl.perfil,
  COUNT(*) AS abastecimentos,
  ROUND(SUM(a.litros), 2) AS litros,
  ROUND(SUM(a.valor_total), 2) AS faturamento
FROM abastecimentos a
JOIN combustiveis c ON c.id = a.combustivel_id
JOIN bombas b ON b.id = a.bomba_id
JOIN clientes cl ON cl.id = a.cliente_id
WHERE a.status = 'Concluído'
GROUP BY DATE_FORMAT(a.data_hora, '%Y-%m'), YEAR(a.data_hora), MONTH(a.data_hora),
         a.combustivel_id, c.nome, a.bomba_id, b.numero, cl.perfil;

CREATE VIEW vw_vendas_combustivel AS
SELECT
  c.id AS combustivel_id,
  c.nome AS combustivel,
  COUNT(*) AS abastecimentos,
  ROUND(SUM(a.litros), 2) AS litros,
  ROUND(SUM(a.valor_total), 2) AS faturamento,
  ROUND(AVG(a.valor_total), 2) AS ticket_medio
FROM abastecimentos a
JOIN combustiveis c ON c.id = a.combustivel_id
WHERE a.status = 'Concluído'
GROUP BY c.id, c.nome;

CREATE VIEW vw_clientes AS
SELECT
  cl.id,
  cl.nome,
  cl.perfil,
  cl.telefone,
  cl.data_cadastro,
  COUNT(a.id) AS abastecimentos,
  ROUND(COALESCE(SUM(a.litros), 0), 2) AS litros,
  ROUND(COALESCE(SUM(a.valor_total), 0), 2) AS faturamento,
  ROUND(COALESCE(AVG(a.valor_total), 0), 2) AS ticket_medio,
  MAX(a.data_hora) AS ultimo_abastecimento
FROM clientes cl
LEFT JOIN abastecimentos a ON a.cliente_id = cl.id AND a.status = 'Concluído'
GROUP BY cl.id, cl.nome, cl.perfil, cl.telefone, cl.data_cadastro;

CREATE VIEW vw_top_clientes AS
SELECT
  cl.id,
  cl.nome,
  cl.perfil,
  COUNT(a.id) AS abastecimentos,
  ROUND(SUM(a.litros), 2) AS litros,
  ROUND(SUM(a.valor_total), 2) AS faturamento
FROM clientes cl
JOIN abastecimentos a ON a.cliente_id = cl.id
WHERE a.status = 'Concluído'
GROUP BY cl.id, cl.nome, cl.perfil
ORDER BY faturamento DESC;

CREATE VIEW vw_formas_pagamento AS
SELECT
  a.forma_pagamento,
  COUNT(*) AS abastecimentos,
  ROUND(SUM(a.litros), 2) AS litros,
  ROUND(SUM(a.valor_total), 2) AS faturamento,
  ROUND(AVG(a.valor_total), 2) AS ticket_medio
FROM abastecimentos a
WHERE a.status = 'Concluído'
GROUP BY a.forma_pagamento;

CREATE VIEW vw_desempenho_perfil AS
SELECT
  cl.perfil,
  COUNT(DISTINCT cl.id) AS clientes,
  COUNT(a.id) AS abastecimentos,
  ROUND(COALESCE(SUM(a.litros), 0), 2) AS litros,
  ROUND(COALESCE(SUM(a.valor_total), 0), 2) AS faturamento,
  ROUND(COALESCE(AVG(a.valor_total), 0), 2) AS ticket_medio
FROM clientes cl
LEFT JOIN abastecimentos a ON a.cliente_id = cl.id AND a.status = 'Concluído'
GROUP BY cl.perfil;

CREATE VIEW vw_fluxo_horario AS
SELECT
  HOUR(a.data_hora) AS hora,
  DATE(a.data_hora) AS data,
  a.bomba_id,
  b.numero AS bomba,
  cl.perfil,
  c.nome AS combustivel,
  COUNT(*) AS veiculos,
  ROUND(SUM(a.litros), 2) AS litros,
  ROUND(SUM(a.valor_total), 2) AS faturamento
FROM abastecimentos a
JOIN bombas b ON b.id = a.bomba_id
JOIN clientes cl ON cl.id = a.cliente_id
JOIN combustiveis c ON c.id = a.combustivel_id
WHERE a.status = 'Concluído'
GROUP BY HOUR(a.data_hora), DATE(a.data_hora), a.bomba_id, b.numero, cl.perfil, c.nome;

CREATE VIEW vw_fluxo_dia_semana AS
SELECT
  DAYOFWEEK(a.data_hora) AS dia_numero,
  ELT(DAYOFWEEK(a.data_hora), 'Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado') AS dia_semana,
  CASE
    WHEN HOUR(a.data_hora) BETWEEN 0 AND 5 THEN 'Madrugada'
    WHEN HOUR(a.data_hora) BETWEEN 6 AND 11 THEN 'Manhã'
    WHEN HOUR(a.data_hora) BETWEEN 12 AND 17 THEN 'Tarde'
    ELSE 'Noite'
  END AS periodo,
  a.bomba_id,
  b.numero AS bomba,
  COUNT(*) AS veiculos,
  ROUND(SUM(a.valor_total), 2) AS faturamento
FROM abastecimentos a
JOIN bombas b ON b.id = a.bomba_id
WHERE a.status = 'Concluído'
GROUP BY DAYOFWEEK(a.data_hora),
         ELT(DAYOFWEEK(a.data_hora), 'Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'),
         CASE
           WHEN HOUR(a.data_hora) BETWEEN 0 AND 5 THEN 'Madrugada'
           WHEN HOUR(a.data_hora) BETWEEN 6 AND 11 THEN 'Manhã'
           WHEN HOUR(a.data_hora) BETWEEN 12 AND 17 THEN 'Tarde'
           ELSE 'Noite'
         END,
         a.bomba_id, b.numero;

CREATE VIEW vw_fluxo_periodo AS
SELECT
  CASE
    WHEN HOUR(a.data_hora) BETWEEN 0 AND 5 THEN 'Madrugada'
    WHEN HOUR(a.data_hora) BETWEEN 6 AND 11 THEN 'Manhã'
    WHEN HOUR(a.data_hora) BETWEEN 12 AND 17 THEN 'Tarde'
    ELSE 'Noite'
  END AS periodo,
  COUNT(*) AS veiculos,
  ROUND(AVG(at.tempo_fila), 1) AS tempo_fila_medio,
  ROUND(AVG(at.tempo_atendimento), 1) AS tempo_atendimento_medio,
  ROUND(SUM(a.valor_total), 2) AS faturamento
FROM abastecimentos a
LEFT JOIN atendimentos at ON at.abastecimento_id = a.id
WHERE a.status = 'Concluído'
GROUP BY CASE
  WHEN HOUR(a.data_hora) BETWEEN 0 AND 5 THEN 'Madrugada'
  WHEN HOUR(a.data_hora) BETWEEN 6 AND 11 THEN 'Manhã'
  WHEN HOUR(a.data_hora) BETWEEN 12 AND 17 THEN 'Tarde'
  ELSE 'Noite'
END;

CREATE VIEW vw_desempenho_bombas AS
SELECT
  b.id AS bomba_id,
  b.numero AS bomba,
  b.status,
  COUNT(a.id) AS abastecimentos,
  COUNT(DISTINCT a.veiculo_id) AS veiculos,
  ROUND(COALESCE(SUM(a.litros), 0), 2) AS litros,
  ROUND(COALESCE(SUM(a.valor_total), 0), 2) AS faturamento,
  ROUND(COALESCE(AVG(at.tempo_fila), 0), 1) AS tempo_fila_medio,
  ROUND(COALESCE(AVG(at.tempo_atendimento), 0), 1) AS tempo_atendimento_medio
FROM bombas b
LEFT JOIN abastecimentos a ON a.bomba_id = b.id AND a.status = 'Concluído'
LEFT JOIN atendimentos at ON at.abastecimento_id = a.id
GROUP BY b.id, b.numero, b.status;

CREATE VIEW vw_estoque_atual AS
SELECT
  c.id AS combustivel_id,
  c.nome AS combustivel,
  c.unidade,
  c.estoque_minimo,
  ROUND(COALESCE(SUM(CASE WHEN e.tipo = 'Entrada' THEN e.quantidade ELSE 0 END), 0), 2) AS entradas,
  ROUND(COALESCE(SUM(CASE WHEN e.tipo = 'Saída' THEN e.quantidade ELSE 0 END), 0), 2) AS saidas_ajuste,
  ROUND(COALESCE((
    SELECT SUM(a.litros)
    FROM abastecimentos a
    WHERE a.combustivel_id = c.id AND a.status = 'Concluído'
  ), 0), 2) AS consumo_vendas,
  ROUND(
    COALESCE(SUM(CASE WHEN e.tipo = 'Entrada' THEN e.quantidade ELSE 0 END), 0)
    - COALESCE(SUM(CASE WHEN e.tipo = 'Saída' THEN e.quantidade ELSE 0 END), 0)
    - COALESCE((
        SELECT SUM(a.litros)
        FROM abastecimentos a
        WHERE a.combustivel_id = c.id AND a.status = 'Concluído'
      ), 0)
  , 2) AS estoque_atual
FROM combustiveis c
LEFT JOIN estoque_movimentos e ON e.combustivel_id = c.id
GROUP BY c.id, c.nome, c.unidade, c.estoque_minimo;

CREATE VIEW vw_consumo_diario AS
SELECT
  DATE(a.data_hora) AS data,
  a.combustivel_id,
  c.nome AS combustivel,
  ROUND(SUM(a.litros), 2) AS consumo
FROM abastecimentos a
JOIN combustiveis c ON c.id = a.combustivel_id
WHERE a.status = 'Concluído'
GROUP BY DATE(a.data_hora), a.combustivel_id, c.nome;

CREATE VIEW vw_consumo_mensal AS
SELECT
  DATE_FORMAT(a.data_hora, '%Y-%m') AS mes,
  a.combustivel_id,
  c.nome AS combustivel,
  ROUND(SUM(a.litros), 2) AS consumo
FROM abastecimentos a
JOIN combustiveis c ON c.id = a.combustivel_id
WHERE a.status = 'Concluído'
GROUP BY DATE_FORMAT(a.data_hora, '%Y-%m'), a.combustivel_id, c.nome;

CREATE VIEW vw_alerta_estoque AS
SELECT
  e.combustivel_id,
  e.combustivel,
  e.estoque_atual,
  e.estoque_minimo,
  ROUND(COALESCE(c.consumo_diario, 0), 2) AS consumo_dia,
  CASE
    WHEN COALESCE(c.consumo_diario, 0) <= 0 THEN NULL
    ELSE ROUND(e.estoque_atual / c.consumo_diario, 1)
  END AS dias_estoque,
  CASE
    WHEN e.estoque_atual <= e.estoque_minimo THEN 'CRÍTICO'
    WHEN COALESCE(c.consumo_diario, 0) > 0 AND (e.estoque_atual / c.consumo_diario) < 5 THEN 'ATENÇÃO'
    ELSE 'NORMAL'
  END AS status,
  CASE
    WHEN e.estoque_atual <= e.estoque_minimo THEN 'Repor imediatamente'
    WHEN COALESCE(c.consumo_diario, 0) > 0 AND (e.estoque_atual / c.consumo_diario) < 5 THEN 'Programar reposição'
    ELSE 'Estoque dentro da normalidade'
  END AS recomendacao
FROM vw_estoque_atual e
LEFT JOIN (
  SELECT
    combustivel_id,
    SUM(consumo) / GREATEST(COUNT(DISTINCT data), 1) AS consumo_diario
  FROM vw_consumo_diario
  GROUP BY combustivel_id
) c ON c.combustivel_id = e.combustivel_id;

CREATE VIEW vw_fornecedores AS
SELECT
  f.id,
  f.nome,
  f.prazo_medio_dias,
  COUNT(e.id) AS entregas,
  ROUND(COALESCE(SUM(CASE WHEN e.tipo = 'Entrada' THEN e.quantidade ELSE 0 END), 0), 2) AS volume_entregue
FROM fornecedores f
LEFT JOIN estoque_movimentos e ON e.fornecedor_id = f.id
GROUP BY f.id, f.nome, f.prazo_medio_dias;

CREATE VIEW vw_ocorrencias_tipo AS
SELECT
  tipo,
  COUNT(*) AS total,
  ROUND(AVG(tempo_resposta), 1) AS tempo_resposta_medio
FROM ocorrencias_seguranca
GROUP BY tipo;

CREATE VIEW vw_ocorrencias_local AS
SELECT
  local,
  COUNT(*) AS total,
  SUM(CASE WHEN gravidade IN ('Alta', 'Crítica') THEN 1 ELSE 0 END) AS graves
FROM ocorrencias_seguranca
GROUP BY local;

CREATE VIEW vw_ocorrencias_gravidade AS
SELECT
  gravidade,
  COUNT(*) AS total,
  ROUND(AVG(tempo_resposta), 1) AS tempo_resposta_medio
FROM ocorrencias_seguranca
GROUP BY gravidade;

CREATE VIEW vw_ocorrencias_horario AS
SELECT
  HOUR(data_hora) AS hora,
  COUNT(*) AS total
FROM ocorrencias_seguranca
GROUP BY HOUR(data_hora);

CREATE VIEW vw_tempo_resposta AS
SELECT
  tipo,
  gravidade,
  COUNT(*) AS total,
  ROUND(AVG(tempo_resposta), 1) AS tempo_medio,
  MIN(tempo_resposta) AS tempo_minimo,
  MAX(tempo_resposta) AS tempo_maximo
FROM ocorrencias_seguranca
GROUP BY tipo, gravidade;
