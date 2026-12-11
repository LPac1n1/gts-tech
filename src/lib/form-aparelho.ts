import type { Aparelho, DadosModelo, DadosTabela, Marca, Opcao, Servico, Tabela } from './catalogo';
import { lerPreco, precoParaCampo } from './formato';

export const LINHAS_TELA = 3;
export const LINHAS_BATERIA = 2;
const PRECO_MAXIMO = 10_000_000; // R$ 100.000,00

export interface LinhaForm {
  opcao: string;
  valor: string;
}

// ---------- Leitura e validação comuns ----------

function completar(linhas: LinhaForm[], total: number): LinhaForm[] {
  const copia = linhas.slice(0, total);
  while (copia.length < total) copia.push({ opcao: '', valor: '' });
  return copia;
}

const paraLinhas = (opcoes: Opcao[]) => opcoes.map((o) => ({ opcao: o.opcao, valor: precoParaCampo(o.valor) }));

const texto = (form: FormData, chave: string, max: number) =>
  String(form.get(chave) ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

function lerLinhas(form: FormData, prefixo: string, total: number): LinhaForm[] {
  const linhas: LinhaForm[] = [];
  for (let i = 0; i < Math.min(total, 10); i++) {
    linhas.push({ opcao: texto(form, `${prefixo}_opcao_${i}`, 20), valor: texto(form, `${prefixo}_valor_${i}`, 15) });
  }
  return linhas;
}

function validarLinhas(linhas: LinhaForm[]): { opcoes: Opcao[]; erro?: string } {
  const preenchidas = linhas.filter((l) => l.opcao || l.valor);
  const opcoes: Opcao[] = [];
  for (const l of preenchidas) {
    if (!l.valor) return { opcoes, erro: `Informe o preço${l.opcao ? ` da opção ${l.opcao}` : ''}.` };
    const valor = lerPreco(l.valor);
    if (valor === null || valor > PRECO_MAXIMO) {
      return { opcoes, erro: `Preço inválido: "${l.valor}". Use só números, por exemplo 150 ou 150,90.` };
    }
    opcoes.push({ opcao: l.opcao, valor });
  }
  if (opcoes.length > 1 && opcoes.some((o) => !o.opcao)) {
    return { opcoes, erro: 'Com mais de um preço, dê um nome a cada opção (ex.: LCD, OLED).' };
  }
  const nomes = opcoes.map((o) => o.opcao.toLowerCase());
  if (new Set(nomes).size !== nomes.length) {
    return { opcoes, erro: 'Há opções com o mesmo nome.' };
  }
  return { opcoes };
}

const linhasDoForm = (form: FormData, chave: string, padrao: number) => Number(form.get(chave)) || padrao;

// ---------- Aparelho ----------

export interface ValoresForm {
  marcaId: string;
  nome: string;
  ativo: boolean;
  tabelaTelaId: string;
  tabelaBateriaId: string;
  /** Preços próprios do aparelho (vazio = usa a tabela). */
  tela: LinhaForm[];
  bateria: LinhaForm[];
}

export type ErrosForm = Partial<
  Record<'marcaId' | 'nome' | 'tabelaTelaId' | 'tabelaBateriaId' | 'tela' | 'bateria' | 'geral', string>
>;

export function valoresVazios(marcaId = ''): ValoresForm {
  return {
    marcaId,
    nome: '',
    ativo: true,
    tabelaTelaId: '',
    tabelaBateriaId: '',
    tela: completar([], LINHAS_TELA),
    bateria: completar([], LINHAS_BATERIA),
  };
}

export function valoresDoAparelho(a: Aparelho): ValoresForm {
  return {
    marcaId: String(a.marcaId),
    nome: a.modelo,
    ativo: a.ativo,
    tabelaTelaId: a.tabelaTelaId ? String(a.tabelaTelaId) : '',
    tabelaBateriaId: a.tabelaBateriaId ? String(a.tabelaBateriaId) : '',
    tela: completar(paraLinhas(a.proprio.tela), Math.max(LINHAS_TELA, a.proprio.tela.length)),
    bateria: completar(paraLinhas(a.proprio.bateria), Math.max(LINHAS_BATERIA, a.proprio.bateria.length)),
  };
}

export function lerFormAparelho(
  form: FormData,
  marcas: Marca[],
  tabelas: Tabela[],
): { valores: ValoresForm; erros: ErrosForm; dados: DadosModelo | null } {
  const valores: ValoresForm = {
    marcaId: texto(form, 'marca_id', 12),
    nome: texto(form, 'nome', 60),
    ativo: form.get('ativo') === 'on',
    tabelaTelaId: texto(form, 'tabela_tela_id', 12),
    tabelaBateriaId: texto(form, 'tabela_bateria_id', 12),
    tela: lerLinhas(form, 'tela', linhasDoForm(form, 'linhas_tela', LINHAS_TELA)),
    bateria: lerLinhas(form, 'bateria', linhasDoForm(form, 'linhas_bateria', LINHAS_BATERIA)),
  };
  const erros: ErrosForm = {};

  const marcaId = Number(valores.marcaId);
  if (!Number.isInteger(marcaId) || !marcas.some((m) => m.id === marcaId)) erros.marcaId = 'Escolha a marca.';
  if (valores.nome.length < 2) erros.nome = 'Informe o modelo (ex.: Galaxy A15, Moto G15, iPhone 11).';

  const lerTabela = (valor: string, servico: Servico): number | null | undefined => {
    if (!valor) return null;
    const id = Number(valor);
    return tabelas.some((t) => t.id === id && t.servico === servico) ? id : undefined;
  };
  const tabelaTelaId = lerTabela(valores.tabelaTelaId, 'tela');
  if (tabelaTelaId === undefined) erros.tabelaTelaId = 'Escolha uma tabela de tela da lista.';
  const tabelaBateriaId = lerTabela(valores.tabelaBateriaId, 'bateria');
  if (tabelaBateriaId === undefined) erros.tabelaBateriaId = 'Escolha uma tabela de bateria da lista.';

  const tela = validarLinhas(valores.tela);
  if (tela.erro) erros.tela = tela.erro;
  const bateria = validarLinhas(valores.bateria);
  if (bateria.erro) erros.bateria = bateria.erro;

  const valido = Object.keys(erros).length === 0;
  return {
    valores,
    erros,
    dados: valido
      ? {
          marcaId,
          nome: valores.nome,
          ativo: valores.ativo,
          tabelaTelaId: tabelaTelaId ?? null,
          tabelaBateriaId: tabelaBateriaId ?? null,
          tela: tela.opcoes,
          bateria: bateria.opcoes,
        }
      : null,
  };
}

// ---------- Tabela de preço ----------

export const LINHAS_TABELA = 4;
export const MARCA_OUTRAS = 'outras';

export interface ValoresTabela {
  servico: Servico;
  marcaId: string;
  nome: string;
  ordem: string;
  opcoes: LinhaForm[];
}

export type ErrosTabela = Partial<Record<'marcaId' | 'nome' | 'ordem' | 'opcoes' | 'geral', string>>;

export function tabelaVazia(servico: Servico, marcaId = ''): ValoresTabela {
  return { servico, marcaId, nome: '', ordem: '100', opcoes: completar([], LINHAS_TABELA) };
}

export function valoresDaTabela(t: Tabela): ValoresTabela {
  return {
    servico: t.servico,
    marcaId: t.marcaId === null ? MARCA_OUTRAS : String(t.marcaId),
    nome: t.nome,
    ordem: String(t.ordem),
    opcoes: completar(paraLinhas(t.opcoes), Math.max(LINHAS_TABELA, t.opcoes.length + 1)),
  };
}

export function lerFormTabela(
  form: FormData,
  servico: Servico,
  marcas: Marca[],
): { valores: ValoresTabela; erros: ErrosTabela; dados: DadosTabela | null } {
  const valores: ValoresTabela = {
    servico,
    marcaId: texto(form, 'marca_id', 12),
    nome: texto(form, 'nome', 50),
    ordem: texto(form, 'ordem', 4),
    opcoes: lerLinhas(form, 'opcao', linhasDoForm(form, 'linhas_opcao', LINHAS_TABELA)),
  };
  const erros: ErrosTabela = {};

  // "outras" = Outras marcas (aparelhos que não estão na lista).
  const marcaId = valores.marcaId === MARCA_OUTRAS ? null : Number(valores.marcaId);
  if (marcaId !== null && !marcas.some((m) => m.id === marcaId)) erros.marcaId = 'Escolha a marca.';
  if (valores.nome.length < 2) erros.nome = 'Dê um nome à tabela (ex.: Linha A, Todos os modelos).';
  const ordem = valores.ordem ? Number(valores.ordem) : 100;
  if (!Number.isInteger(ordem) || ordem < 0 || ordem > 999) erros.ordem = 'Use um número de 0 a 999.';

  const opcoes = validarLinhas(valores.opcoes);
  if (opcoes.erro) erros.opcoes = opcoes.erro;

  const valido = Object.keys(erros).length === 0;
  return {
    valores,
    erros,
    dados: valido ? { servico, marcaId, nome: valores.nome, ordem, opcoes: opcoes.opcoes } : null,
  };
}
