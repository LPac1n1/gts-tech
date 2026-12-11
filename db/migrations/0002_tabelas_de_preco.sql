-- Tabelas de preço por família de aparelhos (ex.: "Samsung · Linha A").
-- Cada aparelho aponta para uma tabela de tela e uma de bateria; mudar a tabela muda o preço de todos de uma vez.
-- A tabela "precos" (da 0001) passa a guardar só preços próprios de um aparelho, que substituem os da tabela.

CREATE TABLE tabelas (
  id INTEGER PRIMARY KEY,
  servico TEXT NOT NULL CHECK (servico IN ('tela', 'bateria')),
  -- Marca vazia = "Outras marcas": vale para aparelhos que não estão na lista.
  marca_id INTEGER REFERENCES marcas (id) ON DELETE SET NULL,
  nome TEXT NOT NULL,
  ordem INTEGER NOT NULL DEFAULT 100,
  UNIQUE (servico, marca_id, nome COLLATE NOCASE)
);

CREATE TABLE tabela_precos (
  id INTEGER PRIMARY KEY,
  tabela_id INTEGER NOT NULL REFERENCES tabelas (id) ON DELETE CASCADE,
  opcao TEXT NOT NULL DEFAULT '',
  valor INTEGER NOT NULL CHECK (valor >= 0),
  UNIQUE (tabela_id, opcao)
);

ALTER TABLE modelos ADD COLUMN tabela_tela_id INTEGER REFERENCES tabelas (id);
ALTER TABLE modelos ADD COLUMN tabela_bateria_id INTEGER REFERENCES tabelas (id);

CREATE INDEX idx_tabela_precos_tabela ON tabela_precos (tabela_id);
CREATE INDEX idx_modelos_tabela_tela ON modelos (tabela_tela_id);
CREATE INDEX idx_modelos_tabela_bateria ON modelos (tabela_bateria_id);
