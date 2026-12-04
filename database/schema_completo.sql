CREATE DATABASE IF NOT EXISTS ordens_servico
    DEFAULT CHARACTER SET utf8mb4
    DEFAULT COLLATE utf8mb4_unicode_ci;

USE ordens_servico;


-- =============================================================================
-- 2. TABELAS
-- =============================================================================

-- -----------------------------------------------------------------------------
-- usuarios — quem acessa o sistema.
--   perfil: usuario (acompanha as próprias ordens) | admin (gerencia tudo)
-- -----------------------------------------------------------------------------
CREATE TABLE usuarios (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL,
    senha_hash VARCHAR(100) NOT NULL,
    perfil ENUM('usuario', 'admin') NOT NULL DEFAULT 'usuario',
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    trocar_senha BOOLEAN NOT NULL DEFAULT TRUE,
    ultimo_acesso DATETIME NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_usuarios_email UNIQUE (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- -----------------------------------------------------------------------------
-- sessoes — sessões de login (refresh token).
-- -----------------------------------------------------------------------------
CREATE TABLE sessoes (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT UNSIGNED NOT NULL,
    token_hash CHAR(64) NOT NULL,
    user_agent VARCHAR(255) NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expira_em DATETIME NOT NULL,
    revogado_em DATETIME NULL,
    CONSTRAINT uk_sessoes_token_hash UNIQUE (token_hash),
    CONSTRAINT fk_sessoes_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_sessoes_usuario ON sessoes(usuario_id);


-- -----------------------------------------------------------------------------
-- clientes — pessoas ou empresas que solicitam os serviços.
-- -----------------------------------------------------------------------------
CREATE TABLE clientes (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    telefone VARCHAR(20) NOT NULL,
    email VARCHAR(150) NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uk_clientes_email UNIQUE (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- -----------------------------------------------------------------------------
-- tipos_servicos — serviços oferecidos pelo estabelecimento.
--   valor_base: valor inicial cobrado pelo serviço.
-- -----------------------------------------------------------------------------
CREATE TABLE tipos_servicos (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(80) NOT NULL,
    descricao TEXT NULL,
    valor_base DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uk_tipos_servicos_nome UNIQUE (nome)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- -----------------------------------------------------------------------------
-- status_ordens — etapas do atendimento da ordem de serviço.
--   tipo: aberto | andamento | concluido | cancelado
--   inicial: TRUE = status inicial de toda ordem de serviço.
-- -----------------------------------------------------------------------------
CREATE TABLE status_ordens (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(30) NOT NULL,
    tipo ENUM('aberto', 'andamento', 'concluido', 'cancelado') NOT NULL DEFAULT 'andamento',
    inicial BOOLEAN NOT NULL DEFAULT FALSE,
    cor VARCHAR(20) NOT NULL DEFAULT 'neutro',
    ordem INT NOT NULL DEFAULT 0,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uk_status_ordens_nome UNIQUE (nome)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- -----------------------------------------------------------------------------
-- ordens_servicos — registro dos serviços solicitados pelos clientes.
--   cliente_id: cliente que solicitou o serviço.
--   tipo_servico_id: tipo de serviço solicitado.
--   usuario_id: usuário responsável pelo registro da ordem.
--   status_id: situação atual da ordem de serviço.
-- -----------------------------------------------------------------------------
CREATE TABLE ordens_servicos (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    cliente_id INT UNSIGNED NOT NULL,
    tipo_servico_id INT UNSIGNED NOT NULL,
    usuario_id INT UNSIGNED NOT NULL,
    descricao TEXT NOT NULL,
    valor DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    data_abertura DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    data_encerramento DATETIME NULL,
    status_id INT UNSIGNED NOT NULL,
    CONSTRAINT fk_ordens_cliente FOREIGN KEY (cliente_id) REFERENCES clientes(id),
    CONSTRAINT fk_ordens_tipo_servico FOREIGN KEY (tipo_servico_id) REFERENCES tipos_servicos(id),
    CONSTRAINT fk_ordens_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    CONSTRAINT fk_ordens_status FOREIGN KEY (status_id) REFERENCES status_ordens(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_ordens_cliente ON ordens_servicos(cliente_id);
CREATE INDEX idx_ordens_tipo_servico ON ordens_servicos(tipo_servico_id);
CREATE INDEX idx_ordens_usuario ON ordens_servicos(usuario_id);
CREATE INDEX idx_ordens_status ON ordens_servicos(status_id);
CREATE INDEX idx_ordens_data_abertura ON ordens_servicos(data_abertura);


-- -----------------------------------------------------------------------------
-- historico_ordens — linha do tempo das ordens de serviço.
--   tipo: abertura | edicao | status | valor | observacao
--   valores como TEXTO: registram o que foi alterado.
-- -----------------------------------------------------------------------------
CREATE TABLE historico_ordens (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ordem_servico_id INT UNSIGNED NOT NULL,
    usuario_id INT UNSIGNED NOT NULL,
    tipo ENUM('abertura', 'edicao', 'status', 'valor', 'observacao') NOT NULL,
    valor_anterior VARCHAR(255) NULL,
    valor_novo VARCHAR(255) NULL,
    texto TEXT NULL,
    interna BOOLEAN NOT NULL DEFAULT FALSE,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_historico_ordem FOREIGN KEY (ordem_servico_id) REFERENCES ordens_servicos(id) ON DELETE CASCADE,
    CONSTRAINT fk_historico_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_historico_ordem ON historico_ordens(ordem_servico_id, criado_em);


-- =============================================================================
-- 3. DADOS INICIAIS (obrigatórios)
-- =============================================================================

INSERT INTO status_ordens (nome, tipo, inicial, cor, ordem) VALUES
('Aberta',       'aberto',    TRUE,  'info',    1),
('Em andamento', 'andamento', FALSE, 'aviso',   2),
('Concluída',    'concluido', FALSE, 'sucesso', 3),
('Cancelada',    'cancelado', FALSE, 'neutro',  4);


-- Primeiro administrador.
--   E-mail: admin@ordens.local
--   Senha temporária: Trocar@123 (troca obrigatória no primeiro login)
INSERT INTO usuarios (nome, email, senha_hash, perfil, trocar_senha) VALUES
('Administrador', 'admin@ordens.local', '$2a$10$HL3Trqy86veuZdAAaRbikOnDAX2b41.YzFUnAFPiRxXq3TZrvF5T.', 'admin', TRUE);


-- =============================================================================
-- 4. DADOS DE EXEMPLO (OPCIONAL — para aula e testes)
-- =============================================================================

INSERT INTO clientes (nome, telefone, email) VALUES
('João Silva',      '(33) 99999-1111', 'joao@exemplo.com'),
('Mariana Costa',   '(33) 99999-2222', 'mariana@exemplo.com'),
('Carlos Oliveira', '(33) 99999-3333', 'carlos@exemplo.com'),
('Ana Souza',       '(33) 99999-4444', 'ana@exemplo.com');


INSERT INTO tipos_servicos (nome, descricao, valor_base) VALUES
('Manutenção', 'Serviços gerais de manutenção.', 100.00),
('Instalação', 'Instalação de equipamentos e componentes.', 150.00),
('Reparo', 'Reparo de equipamentos e estruturas.', 80.00),
('Revisão', 'Verificação e revisão geral.', 50.00);


INSERT INTO usuarios (nome, email, senha_hash, perfil, trocar_senha) VALUES
('João Silva',      'usuario1@exemplo.com', '$2a$10$HL3Trqy86veuZdAAaRbikOnDAX2b41.YzFUnAFPiRxXq3TZrvF5T.', 'usuario', TRUE),
('Mariana Costa',   'usuario2@exemplo.com', '$2a$10$HL3Trqy86veuZdAAaRbikOnDAX2b41.YzFUnAFPiRxXq3TZrvF5T.', 'usuario', TRUE);


INSERT INTO ordens_servicos (
    cliente_id,
    tipo_servico_id,
    usuario_id,
    descricao,
    valor,
    status_id
)
SELECT
    c.id,
    ts.id,
    u.id,
    d.descricao,
    d.valor,
    s.id
FROM (
    SELECT
        'joao@exemplo.com' AS email_cliente,
        'usuario1@exemplo.com' AS email_usuario,
        'Manutenção' AS servico,
        'Manutenção preventiva solicitada pelo cliente.' AS descricao,
        100.00 AS valor,
        'Aberta' AS status

    UNION ALL SELECT
        'mariana@exemplo.com',
        'usuario2@exemplo.com',
        'Instalação',
        'Instalação de equipamento solicitada pela cliente.',
        150.00,
        'Em andamento'

    UNION ALL SELECT
        'carlos@exemplo.com',
        'usuario1@exemplo.com',
        'Reparo',
        'Reparo de equipamento apresentado pelo cliente.',
        80.00,
        'Aberta'

    UNION ALL SELECT
        'ana@exemplo.com',
        'usuario2@exemplo.com',
        'Revisão',
        'Revisão geral solicitada pela cliente.',
        50.00,
        'Concluída'
) AS d
JOIN clientes c ON c.email = d.email_cliente
JOIN usuarios u ON u.email = d.email_usuario
JOIN tipos_servicos ts ON ts.nome = d.servico
JOIN status_ordens s ON s.nome = d.status;


-- Linha de abertura no histórico de cada ordem de serviço.
INSERT INTO historico_ordens (
    ordem_servico_id,
    usuario_id,
    tipo,
    valor_novo,
    criado_em
)
SELECT
    os.id,
    os.usuario_id,
    'abertura',
    'Aberta',
    os.data_abertura
FROM ordens_servicos os;


-- =============================================================================
-- 5. USUÁRIO DO APLICATIVO (OPCIONAL — recomendado em produção)
-- =============================================================================

-- CREATE USER 'ordens_app'@'localhost' IDENTIFIED BY 'TROQUE-POR-UMA-SENHA-FORTE';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ordens_servico.* TO 'ordens_app'@'localhost';
-- FLUSH PRIVILEGES;
-- Completa o histórico e a data de encerramento dos exemplos.
UPDATE ordens_servicos o JOIN status_ordens s ON s.id=o.status_id SET o.data_encerramento=o.data_abertura WHERE s.tipo IN ('concluido','cancelado') AND o.data_encerramento IS NULL;
INSERT INTO historico_ordens (ordem_servico_id,usuario_id,tipo,valor_anterior,valor_novo,criado_em)
SELECT o.id,(SELECT id FROM usuarios WHERE perfil='admin' ORDER BY id LIMIT 1),'status','Aberta',s.nome,o.data_abertura FROM ordens_servicos o JOIN status_ordens s ON s.id=o.status_id WHERE s.tipo <> 'aberto';
