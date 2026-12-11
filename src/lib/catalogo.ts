import { env } from 'cloudflare:workers';
import { nomeAparelho, ordenarNomes, slugify } from './formato';

export type Servico = 'tela' | 'bateria';

export interface Opcao {
  opcao: string;
  valor: number;
}

export interface Aparelho {
  id: number;
  slug: string;
  marcaId: number;
  marca: string;
  modelo: string;
  nome: string;
  ativo: boolean;
  /** Preços que valem no site: os próprios do aparelho, se houver; senão, os da tabela. */
  tela: Opcao[];
  bateria: Opcao[];
  tabelaTelaId: number | null;
  tabelaBateriaId: number | null;
  /** Preços só deste aparelho, que substituem os da tabela. */
  proprio: Record<Servico, Opcao[]>;
}

export interface Tabela {
  id: number;
  servico: Servico;
  /** null = "Outras marcas": vale para aparelhos que não estão na lista. */
  marcaId: number | null;
  marca: string | null;
  nome: string;
  ordem: number;
  opcoes: Opcao[];
  /** Quantos aparelhos usam esta tabela. */
  aparelhos: number;
}

export interface Marca {
  id: number;
  nome: string;
  ordem: number;
  modelos: number;
  tabelas: number;
}

interface LinhaModelo {
  id: number;
  slug: string;
  modelo: string;
  ativo: number;
  tabela_tela_id: number | null;
  tabela_bateria_id: number | null;
  marca_id: number;
  marca: string;
  marca_ordem: number;
}

interface LinhaTabela {
  id: number;
  servico: Servico;
  marca_id: number | null;
  marca: string | null;
  marca_ordem: number | null;
  nome: string;
  ordem: number;
}

interface LinhaPreco {
  dono: number;
  servico: Servico;
  opcao: string;
  valor: number;
}

export interface Catalogo {
  aparelhos: Aparelho[];
  tabelas: Tabela[];
}

function db(): D1Database {
  return env.DB;
}

// Cache curto em memória: a maioria das visitas não chega a consultar o banco.
const TEMPO_CACHE_MS = 60_000;
let cache: { em: number; dados: Catalogo; memo: Map<string, unknown> } | null = null;

export function limparCache(): void {
  cache = null;
}

const porValor = (a: Opcao, b: Opcao) => a.valor - b.valor;

async function carregarTudo(): Promise<Catalogo> {
  const [modelos, proprios, tabelas, precosTabela] = await db().batch([
    db().prepare(
      `SELECT m.id, m.slug, m.nome AS modelo, m.ativo, m.tabela_tela_id, m.tabela_bateria_id,
              ma.id AS marca_id, ma.nome AS marca, ma.ordem AS marca_ordem
         FROM modelos m JOIN marcas ma ON ma.id = m.marca_id`,
    ),
    db().prepare('SELECT modelo_id AS dono, servico, opcao, valor FROM precos'),
    db().prepare(
      `SELECT t.id, t.servico, t.marca_id, ma.nome AS marca, ma.ordem AS marca_ordem, t.nome, t.ordem
         FROM tabelas t LEFT JOIN marcas ma ON ma.id = t.marca_id`,
    ),
    db().prepare(
      `SELECT tp.tabela_id AS dono, t.servico, tp.opcao, tp.valor
         FROM tabela_precos tp JOIN tabelas t ON t.id = tp.tabela_id`,
    ),
  ]);

  const opcoesDaTabela = new Map<number, Opcao[]>();
  for (const p of precosTabela.results as unknown as LinhaPreco[]) {
    const lista = opcoesDaTabela.get(p.dono) ?? [];
    lista.push({ opcao: p.opcao, valor: p.valor });
    opcoesDaTabela.set(p.dono, lista);
  }

  const listaTabelas = (tabelas.results as unknown as LinhaTabela[]).map((t) => ({
    tabela: {
      id: t.id,
      servico: t.servico,
      marcaId: t.marca_id,
      marca: t.marca,
      nome: t.nome,
      ordem: t.ordem,
      opcoes: (opcoesDaTabela.get(t.id) ?? []).sort(porValor),
      aparelhos: 0,
    } satisfies Tabela,
    marcaOrdem: t.marca_ordem ?? Number.MAX_SAFE_INTEGER,
  }));
  const posicaoServico = (s: Servico) => (s === 'tela' ? 0 : 1);
  listaTabelas.sort(
    (a, b) =>
      posicaoServico(a.tabela.servico) - posicaoServico(b.tabela.servico) ||
      a.marcaOrdem - b.marcaOrdem ||
      ordenarNomes(a.tabela.marca ?? '', b.tabela.marca ?? '') ||
      a.tabela.ordem - b.tabela.ordem ||
      ordenarNomes(a.tabela.nome, b.tabela.nome),
  );
  const tabelaPorId = new Map(listaTabelas.map(({ tabela }) => [tabela.id, tabela]));

  const precosProprios = new Map<number, Record<Servico, Opcao[]>>();
  for (const p of proprios.results as unknown as LinhaPreco[]) {
    const registro = precosProprios.get(p.dono) ?? { tela: [], bateria: [] };
    registro[p.servico].push({ opcao: p.opcao, valor: p.valor });
    precosProprios.set(p.dono, registro);
  }

  const lista = (modelos.results as unknown as LinhaModelo[]).map((linha) => {
    const proprio = precosProprios.get(linha.id) ?? { tela: [], bateria: [] };
    proprio.tela.sort(porValor);
    proprio.bateria.sort(porValor);
    const tabelaTela = linha.tabela_tela_id ? tabelaPorId.get(linha.tabela_tela_id) : undefined;
    const tabelaBateria = linha.tabela_bateria_id ? tabelaPorId.get(linha.tabela_bateria_id) : undefined;
    if (tabelaTela) tabelaTela.aparelhos++;
    if (tabelaBateria) tabelaBateria.aparelhos++;
    const aparelho: Aparelho = {
      id: linha.id,
      slug: linha.slug,
      marcaId: linha.marca_id,
      marca: linha.marca,
      modelo: linha.modelo,
      nome: nomeAparelho(linha.marca, linha.modelo),
      ativo: linha.ativo === 1,
      tela: proprio.tela.length ? proprio.tela : (tabelaTela?.opcoes ?? []),
      bateria: proprio.bateria.length ? proprio.bateria : (tabelaBateria?.opcoes ?? []),
      tabelaTelaId: tabelaTela?.id ?? null,
      tabelaBateriaId: tabelaBateria?.id ?? null,
      proprio,
    };
    return { aparelho, marcaOrdem: linha.marca_ordem };
  });
  lista.sort(
    (a, b) =>
      a.marcaOrdem - b.marcaOrdem ||
      ordenarNomes(a.aparelho.marca, b.aparelho.marca) ||
      ordenarNomes(a.aparelho.modelo, b.aparelho.modelo),
  );

  return { aparelhos: lista.map((l) => l.aparelho), tabelas: listaTabelas.map((l) => l.tabela) };
}

async function entradaCache() {
  if (cache && Date.now() - cache.em < TEMPO_CACHE_MS) return cache;
  const dados = await carregarTudo();
  cache = { em: Date.now(), dados, memo: new Map() };
  return cache;
}

async function catalogo(): Promise<Catalogo> {
  return (await entradaCache()).dados;
}

/**
 * Guarda algo calculado a partir do catálogo (ex.: o HTML da lista de aparelhos) até a próxima recarga do cache.
 * As visitas seguintes reaproveitam o resultado e ficam dentro do limite de processamento do plano grátis.
 */
export async function memorizar<T>(chave: string, calcular: (dados: Catalogo) => T): Promise<T> {
  const entrada = await entradaCache();
  if (!entrada.memo.has(chave)) entrada.memo.set(chave, calcular(entrada.dados));
  return entrada.memo.get(chave) as T;
}

/** Todos os aparelhos (ativos e inativos), com cache curto. */
export async function listarTodos(): Promise<Aparelho[]> {
  return (await catalogo()).aparelhos;
}

/** Aparelhos visíveis no site. */
export async function listarAtivos(): Promise<Aparelho[]> {
  return (await listarTodos()).filter((a) => a.ativo);
}

export async function buscarPorSlug(slug: string): Promise<Aparelho | null> {
  return (await listarAtivos()).find((a) => a.slug === slug) ?? null;
}

export function marcasDe(aparelhos: Aparelho[]): string[] {
  const vistas = new Set<string>();
  for (const a of aparelhos) vistas.add(a.marca);
  return [...vistas];
}

/** Tabelas de tela primeiro, depois de bateria; dentro de cada uma, pela ordem das marcas. */
export async function listarTabelas(): Promise<Tabela[]> {
  return (await catalogo()).tabelas;
}

/** Preços de "Outras marcas", para aparelhos que não estão na lista. */
export async function precosGerais(): Promise<Record<Servico, Opcao[]>> {
  const tabelas = await listarTabelas();
  const geral = (servico: Servico) =>
    tabelas.find((t) => t.servico === servico && t.marcaId === null && t.opcoes.length > 0)?.opcoes ?? [];
  return { tela: geral('tela'), bateria: geral('bateria') };
}

/** "Samsung · Linha A", ou "Outras marcas · ..." quando não há marca. */
export function nomeTabela(t: Pick<Tabela, 'marca' | 'nome'>): string {
  return `${t.marca ?? 'Outras marcas'} · ${t.nome}`;
}

// ---------- Painel administrativo ----------

export async function listarMarcas(): Promise<Marca[]> {
  const { results } = await db()
    .prepare(
      `SELECT ma.id, ma.nome, ma.ordem,
              (SELECT COUNT(*) FROM modelos m WHERE m.marca_id = ma.id) AS modelos,
              (SELECT COUNT(*) FROM tabelas t WHERE t.marca_id = ma.id) AS tabelas
         FROM marcas ma
        ORDER BY ma.ordem, ma.nome COLLATE NOCASE`,
    )
    .all<Marca>();
  return results;
}

export async function buscarPorId(id: number): Promise<Aparelho | null> {
  limparCache();
  return (await listarTodos()).find((a) => a.id === id) ?? null;
}

export async function buscarTabela(id: number): Promise<Tabela | null> {
  limparCache();
  return (await listarTabelas()).find((t) => t.id === id) ?? null;
}

export interface DadosModelo {
  marcaId: number;
  nome: string;
  ativo: boolean;
  tabelaTelaId: number | null;
  tabelaBateriaId: number | null;
  /** Preços próprios (vazio = usa a tabela). */
  tela: Opcao[];
  bateria: Opcao[];
}

export interface DadosTabela {
  servico: Servico;
  marcaId: number | null;
  nome: string;
  ordem: number;
  opcoes: Opcao[];
}

async function slugDisponivel(base: string, ignorarId?: number): Promise<string> {
  const { results } = await db()
    .prepare(`SELECT slug FROM modelos WHERE (slug = ?1 OR slug LIKE ?1 || '-%') AND id IS NOT ?2`)
    .bind(base, ignorarId ?? null)
    .all<{ slug: string }>();
  const usados = new Set(results.map((r) => r.slug));
  if (!usados.has(base)) return base;
  let n = 2;
  while (usados.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

function insercoesPreco(modeloId: number, dados: DadosModelo): D1PreparedStatement[] {
  const inserir = db().prepare(
    'INSERT INTO precos (modelo_id, servico, opcao, valor) VALUES (?1, ?2, ?3, ?4)',
  );
  return [
    ...dados.tela.map((o) => inserir.bind(modeloId, 'tela', o.opcao, o.valor)),
    ...dados.bateria.map((o) => inserir.bind(modeloId, 'bateria', o.opcao, o.valor)),
  ];
}

function insercoesTabela(tabelaId: number, opcoes: Opcao[]): D1PreparedStatement[] {
  const inserir = db().prepare('INSERT INTO tabela_precos (tabela_id, opcao, valor) VALUES (?1, ?2, ?3)');
  return opcoes.map((o) => inserir.bind(tabelaId, o.opcao, o.valor));
}

async function nomeDaMarca(marcaId: number): Promise<string | null> {
  const marca = await db()
    .prepare('SELECT nome FROM marcas WHERE id = ?1')
    .bind(marcaId)
    .first<{ nome: string }>();
  return marca?.nome ?? null;
}

export class ErroCatalogo extends Error {}

function traduzirErro(erro: unknown): never {
  const mensagem = erro instanceof Error ? erro.message : String(erro);
  if (mensagem.includes('UNIQUE') && mensagem.includes('tabelas')) {
    throw new ErroCatalogo('Já existe uma tabela com esse nome para essa marca.');
  }
  if (mensagem.includes('UNIQUE') && mensagem.includes('modelos')) {
    throw new ErroCatalogo('Já existe um aparelho com esse nome nessa marca.');
  }
  if (mensagem.includes('UNIQUE') && mensagem.includes('marcas')) {
    throw new ErroCatalogo('Já existe uma marca com esse nome.');
  }
  throw erro;
}

/** Confere se as tabelas escolhidas existem e são do serviço certo. */
async function validarTabelas(dados: DadosModelo): Promise<void> {
  const tabelas = await listarTabelas();
  const confere = (id: number | null, servico: Servico) =>
    id === null || tabelas.some((t) => t.id === id && t.servico === servico);
  if (!confere(dados.tabelaTelaId, 'tela') || !confere(dados.tabelaBateriaId, 'bateria')) {
    limparCache();
    throw new ErroCatalogo('Uma das tabelas escolhidas não existe mais. Atualize a página e escolha de novo.');
  }
}

export async function criarModelo(dados: DadosModelo): Promise<number> {
  const marca = await nomeDaMarca(dados.marcaId);
  if (!marca) throw new ErroCatalogo('Marca não encontrada.');
  await validarTabelas(dados);
  const slug = await slugDisponivel(slugify(nomeAparelho(marca, dados.nome)));
  try {
    const criado = await db()
      .prepare(
        `INSERT INTO modelos (marca_id, nome, slug, ativo, tabela_tela_id, tabela_bateria_id)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6) RETURNING id`,
      )
      .bind(dados.marcaId, dados.nome, slug, dados.ativo ? 1 : 0, dados.tabelaTelaId, dados.tabelaBateriaId)
      .first<{ id: number }>();
    if (!criado) throw new Error('Falha ao criar o aparelho.');
    const precos = insercoesPreco(criado.id, dados);
    if (precos.length) await db().batch(precos);
    return criado.id;
  } catch (erro) {
    traduzirErro(erro);
  } finally {
    limparCache();
  }
}

export async function atualizarModelo(id: number, dados: DadosModelo): Promise<void> {
  const marca = await nomeDaMarca(dados.marcaId);
  if (!marca) throw new ErroCatalogo('Marca não encontrada.');
  await validarTabelas(dados);
  const slug = await slugDisponivel(slugify(nomeAparelho(marca, dados.nome)), id);
  try {
    await db().batch([
      db()
        .prepare(
          `UPDATE modelos
              SET marca_id = ?2, nome = ?3, slug = ?4, ativo = ?5, tabela_tela_id = ?6, tabela_bateria_id = ?7,
                  atualizado_em = datetime('now')
            WHERE id = ?1`,
        )
        .bind(id, dados.marcaId, dados.nome, slug, dados.ativo ? 1 : 0, dados.tabelaTelaId, dados.tabelaBateriaId),
      db().prepare('DELETE FROM precos WHERE modelo_id = ?1').bind(id),
      ...insercoesPreco(id, dados),
    ]);
  } catch (erro) {
    traduzirErro(erro);
  } finally {
    limparCache();
  }
}

export async function excluirModelo(id: number): Promise<void> {
  await db().prepare('DELETE FROM modelos WHERE id = ?1').bind(id).run();
  limparCache();
}

export async function criarTabela(dados: DadosTabela): Promise<number> {
  try {
    const criada = await db()
      .prepare('INSERT INTO tabelas (servico, marca_id, nome, ordem) VALUES (?1, ?2, ?3, ?4) RETURNING id')
      .bind(dados.servico, dados.marcaId, dados.nome, dados.ordem)
      .first<{ id: number }>();
    if (!criada) throw new Error('Falha ao criar a tabela.');
    const precos = insercoesTabela(criada.id, dados.opcoes);
    if (precos.length) await db().batch(precos);
    return criada.id;
  } catch (erro) {
    traduzirErro(erro);
  } finally {
    limparCache();
  }
}

/** O serviço (tela ou bateria) não muda depois de criada: os aparelhos dependem dele. */
export async function atualizarTabela(id: number, dados: Omit<DadosTabela, 'servico'>): Promise<void> {
  try {
    await db().batch([
      db()
        .prepare('UPDATE tabelas SET marca_id = ?2, nome = ?3, ordem = ?4 WHERE id = ?1')
        .bind(id, dados.marcaId, dados.nome, dados.ordem),
      db().prepare('DELETE FROM tabela_precos WHERE tabela_id = ?1').bind(id),
      ...insercoesTabela(id, dados.opcoes),
    ]);
  } catch (erro) {
    traduzirErro(erro);
  } finally {
    limparCache();
  }
}

export async function excluirTabela(id: number): Promise<void> {
  const uso = await db()
    .prepare('SELECT COUNT(*) AS total FROM modelos WHERE tabela_tela_id = ?1 OR tabela_bateria_id = ?1')
    .bind(id)
    .first<{ total: number }>();
  if (uso && uso.total > 0) {
    throw new ErroCatalogo(
      `Esta tabela ainda é usada por ${uso.total} ${uso.total === 1 ? 'aparelho' : 'aparelhos'}. Troque a tabela deles antes de excluir.`,
    );
  }
  await db().prepare('DELETE FROM tabelas WHERE id = ?1').bind(id).run();
  limparCache();
}

export async function criarMarca(nome: string, ordem: number): Promise<void> {
  try {
    await db().prepare('INSERT INTO marcas (nome, ordem) VALUES (?1, ?2)').bind(nome, ordem).run();
  } catch (erro) {
    traduzirErro(erro);
  } finally {
    limparCache();
  }
}

export async function atualizarMarca(id: number, nome: string, ordem: number): Promise<void> {
  try {
    await db().prepare('UPDATE marcas SET nome = ?2, ordem = ?3 WHERE id = ?1').bind(id, nome, ordem).run();
  } catch (erro) {
    traduzirErro(erro);
  } finally {
    limparCache();
  }
}

export async function excluirMarca(id: number): Promise<void> {
  const uso = await db()
    .prepare(
      `SELECT (SELECT COUNT(*) FROM modelos WHERE marca_id = ?1) AS modelos,
              (SELECT COUNT(*) FROM tabelas WHERE marca_id = ?1) AS tabelas`,
    )
    .bind(id)
    .first<{ modelos: number; tabelas: number }>();
  if (uso && uso.modelos > 0) {
    throw new ErroCatalogo('Essa marca ainda tem aparelhos. Exclua ou mova os aparelhos antes.');
  }
  if (uso && uso.tabelas > 0) {
    throw new ErroCatalogo('Essa marca ainda tem tabelas de preço. Exclua as tabelas dela antes.');
  }
  await db().prepare('DELETE FROM marcas WHERE id = ?1').bind(id).run();
  limparCache();
}
