-- Catálogo de aparelhos e preços da GTS Tech.
-- Valores em centavos (R$ 150,00 = 15000).

CREATE TABLE marcas (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
  ordem INTEGER NOT NULL DEFAULT 100
);

CREATE TABLE modelos (
  id INTEGER PRIMARY KEY,
  marca_id INTEGER NOT NULL REFERENCES marcas (id) ON DELETE RESTRICT,
  nome TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (marca_id, nome COLLATE NOCASE)
);

-- Cada linha é uma opção de serviço com preço.
-- opcao vazia = preço único; senão, o tipo da peça (LCD, OLED, AMOLED...).
CREATE TABLE precos (
  id INTEGER PRIMARY KEY,
  modelo_id INTEGER NOT NULL REFERENCES modelos (id) ON DELETE CASCADE,
  servico TEXT NOT NULL CHECK (servico IN ('tela', 'bateria')),
  opcao TEXT NOT NULL DEFAULT '',
  valor INTEGER NOT NULL CHECK (valor >= 0),
  UNIQUE (modelo_id, servico, opcao)
);

CREATE INDEX idx_modelos_marca ON modelos (marca_id);
CREATE INDEX idx_precos_modelo ON precos (modelo_id);

-- Limite de tentativas de login no painel, por IP.
CREATE TABLE login_tentativas (
  ip TEXT PRIMARY KEY,
  falhas INTEGER NOT NULL,
  inicio INTEGER NOT NULL
);

INSERT INTO marcas (nome, ordem) VALUES
  ('Samsung', 1),
  ('Motorola', 2),
  ('iPhone', 3),
  ('Xiaomi', 4);
