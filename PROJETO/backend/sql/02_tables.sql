-- Posto Inteligente — tabelas, chaves e índices
USE posto_inteligente;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS lancamentos;
DROP TABLE IF EXISTS inspecoes;
DROP TABLE IF EXISTS estoque_movimentos;
DROP TABLE IF EXISTS ocorrencias_seguranca;
DROP TABLE IF EXISTS atendimentos;
DROP TABLE IF EXISTS abastecimentos;
DROP TABLE IF EXISTS veiculos;
DROP TABLE IF EXISTS clientes;
DROP TABLE IF EXISTS funcionarios;
DROP TABLE IF EXISTS combustiveis;
DROP TABLE IF EXISTS bombas;
DROP TABLE IF EXISTS fornecedores;
DROP TABLE IF EXISTS usuarios;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE clientes (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome VARCHAR(120) NOT NULL,
  perfil ENUM('Pessoa Física', 'Frota/Empresa', 'Outros') NOT NULL,
  telefone VARCHAR(20) NOT NULL,
  data_cadastro DATE NOT NULL,
  PRIMARY KEY (id),
  INDEX idx_clientes_perfil (perfil),
  INDEX idx_clientes_data_cadastro (data_cadastro)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE veiculos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  cliente_id INT UNSIGNED NOT NULL,
  placa VARCHAR(10) NOT NULL,
  modelo VARCHAR(80) NOT NULL,
  tipo VARCHAR(40) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_veiculos_placa (placa),
  INDEX idx_veiculos_cliente (cliente_id),
  CONSTRAINT fk_veiculos_cliente
    FOREIGN KEY (cliente_id) REFERENCES clientes (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE funcionarios (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome VARCHAR(120) NOT NULL,
  cargo VARCHAR(80) NOT NULL,
  turno ENUM('Manhã', 'Tarde', 'Noite', 'Integral') NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE combustiveis (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome VARCHAR(60) NOT NULL,
  unidade VARCHAR(10) NOT NULL DEFAULT 'L',
  preco_litro DECIMAL(10,2) NOT NULL,
  estoque_minimo DECIMAL(12,2) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uk_combustiveis_nome (nome)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE bombas (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  numero TINYINT UNSIGNED NOT NULL,
  status ENUM('Ativa', 'Manutenção', 'Inativa') NOT NULL DEFAULT 'Ativa',
  PRIMARY KEY (id),
  UNIQUE KEY uk_bombas_numero (numero)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE fornecedores (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome VARCHAR(120) NOT NULL,
  prazo_medio_dias SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE abastecimentos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  cliente_id INT UNSIGNED NOT NULL,
  veiculo_id INT UNSIGNED NOT NULL,
  bomba_id INT UNSIGNED NOT NULL,
  combustivel_id INT UNSIGNED NOT NULL,
  funcionario_id INT UNSIGNED NOT NULL,
  data_hora DATETIME NOT NULL,
  litros DECIMAL(10,2) NOT NULL,
  preco_litro DECIMAL(10,2) NOT NULL,
  valor_total DECIMAL(12,2) NOT NULL,
  forma_pagamento ENUM('Cartão Crédito', 'Cartão Débito', 'PIX', 'Dinheiro') NOT NULL,
  status ENUM('Concluído', 'Pendente', 'Cancelado') NOT NULL DEFAULT 'Concluído',
  PRIMARY KEY (id),
  INDEX idx_abast_data_hora (data_hora),
  INDEX idx_abast_cliente (cliente_id),
  INDEX idx_abast_veiculo (veiculo_id),
  INDEX idx_abast_bomba (bomba_id),
  INDEX idx_abast_combustivel (combustivel_id),
  INDEX idx_abast_funcionario (funcionario_id),
  INDEX idx_abast_status (status),
  INDEX idx_abast_pagamento (forma_pagamento),
  CONSTRAINT fk_abast_cliente
    FOREIGN KEY (cliente_id) REFERENCES clientes (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_abast_veiculo
    FOREIGN KEY (veiculo_id) REFERENCES veiculos (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_abast_bomba
    FOREIGN KEY (bomba_id) REFERENCES bombas (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_abast_combustivel
    FOREIGN KEY (combustivel_id) REFERENCES combustiveis (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_abast_funcionario
    FOREIGN KEY (funcionario_id) REFERENCES funcionarios (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE atendimentos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  abastecimento_id INT UNSIGNED NOT NULL,
  bomba_id INT UNSIGNED NOT NULL,
  funcionario_id INT UNSIGNED NOT NULL,
  data_hora DATETIME NOT NULL,
  tempo_fila SMALLINT UNSIGNED NOT NULL COMMENT 'minutos',
  tempo_atendimento SMALLINT UNSIGNED NOT NULL COMMENT 'minutos',
  status ENUM('Concluído', 'Em andamento', 'Aguardando', 'Cancelado') NOT NULL DEFAULT 'Concluído',
  PRIMARY KEY (id),
  UNIQUE KEY uk_atend_abastecimento (abastecimento_id),
  INDEX idx_atend_data_hora (data_hora),
  INDEX idx_atend_bomba (bomba_id),
  INDEX idx_atend_funcionario (funcionario_id),
  INDEX idx_atend_status (status),
  CONSTRAINT fk_atend_abastecimento
    FOREIGN KEY (abastecimento_id) REFERENCES abastecimentos (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_atend_bomba
    FOREIGN KEY (bomba_id) REFERENCES bombas (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_atend_funcionario
    FOREIGN KEY (funcionario_id) REFERENCES funcionarios (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ocorrencias_seguranca (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  tipo VARCHAR(80) NOT NULL,
  local VARCHAR(80) NOT NULL,
  gravidade ENUM('Baixa', 'Média', 'Alta', 'Crítica') NOT NULL,
  data_hora DATETIME NOT NULL,
  descricao TEXT NOT NULL,
  tempo_resposta SMALLINT UNSIGNED NOT NULL COMMENT 'minutos',
  status ENUM('Aberta', 'Em análise', 'Resolvida') NOT NULL DEFAULT 'Aberta',
  PRIMARY KEY (id),
  INDEX idx_ocor_data_hora (data_hora),
  INDEX idx_ocor_tipo (tipo),
  INDEX idx_ocor_local (local),
  INDEX idx_ocor_gravidade (gravidade),
  INDEX idx_ocor_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE estoque_movimentos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  combustivel_id INT UNSIGNED NOT NULL,
  fornecedor_id INT UNSIGNED NULL,
  data_movimento DATE NOT NULL,
  tipo ENUM('Entrada', 'Saída') NOT NULL,
  quantidade DECIMAL(12,2) NOT NULL,
  observacao VARCHAR(255) NULL,
  PRIMARY KEY (id),
  INDEX idx_est_data (data_movimento),
  INDEX idx_est_combustivel (combustivel_id),
  INDEX idx_est_fornecedor (fornecedor_id),
  INDEX idx_est_tipo (tipo),
  CONSTRAINT fk_est_combustivel
    FOREIGN KEY (combustivel_id) REFERENCES combustiveis (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_est_fornecedor
    FOREIGN KEY (fornecedor_id) REFERENCES fornecedores (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE inspecoes (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  funcionario_id INT UNSIGNED NOT NULL,
  data_hora DATETIME NOT NULL,
  local VARCHAR(80) NOT NULL,
  resultado ENUM('Aprovado', 'Aprovado com ressalvas', 'Reprovado') NOT NULL,
  observacao VARCHAR(255) NULL,
  PRIMARY KEY (id),
  INDEX idx_insp_data_hora (data_hora),
  INDEX idx_insp_funcionario (funcionario_id),
  CONSTRAINT fk_insp_funcionario
    FOREIGN KEY (funcionario_id) REFERENCES funcionarios (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE usuarios (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lancamentos (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
