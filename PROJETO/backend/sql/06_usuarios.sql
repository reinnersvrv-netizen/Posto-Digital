-- Cria a tabela de usuários em bases já existentes, sem apagar os demais dados.
USE posto_inteligente;

CREATE TABLE IF NOT EXISTS usuarios (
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
