USE posto_inteligente;

SELECT 'clientes' AS tabela, COUNT(*) AS total FROM clientes
UNION ALL SELECT 'veiculos', COUNT(*) FROM veiculos
UNION ALL SELECT 'funcionarios', COUNT(*) FROM funcionarios
UNION ALL SELECT 'combustiveis', COUNT(*) FROM combustiveis
UNION ALL SELECT 'bombas', COUNT(*) FROM bombas
UNION ALL SELECT 'fornecedores', COUNT(*) FROM fornecedores
UNION ALL SELECT 'abastecimentos', COUNT(*) FROM abastecimentos
UNION ALL SELECT 'atendimentos', COUNT(*) FROM atendimentos
UNION ALL SELECT 'ocorrencias_seguranca', COUNT(*) FROM ocorrencias_seguranca
UNION ALL SELECT 'estoque_movimentos', COUNT(*) FROM estoque_movimentos
UNION ALL SELECT 'inspecoes', COUNT(*) FROM inspecoes;

SELECT COUNT(*) AS inconsistencias_valor
FROM abastecimentos
WHERE ABS(valor_total - (litros * preco_litro)) > 0.02;
