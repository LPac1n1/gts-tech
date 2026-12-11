// Funções puras, usadas tanto no servidor quanto no navegador.

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 15000 → "R$ 150,00" */
export function formatarPreco(centavos: number): string {
  return moeda.format(centavos / 100).replace(/ /g, ' ');
}

/** "150", "150,5", "1.250,90", "R$ 99" → centavos; null se inválido. */
export function lerPreco(texto: string): number | null {
  let limpo = texto.replace(/r\$/gi, '').replace(/\s/g, '');
  if (!limpo) return null;
  if (limpo.includes(',')) {
    limpo = limpo.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) {
    limpo = limpo.replace(/\./g, '');
  }
  if (!/^\d+(\.\d{1,2})?$/.test(limpo)) return null;
  const centavos = Math.round(Number(limpo) * 100);
  return Number.isSafeInteger(centavos) ? centavos : null;
}

/** Valor para preencher um campo de preço: 15000 → "150,00" */
export function precoParaCampo(centavos: number): string {
  return (centavos / 100).toFixed(2).replace('.', ',');
}

export function semAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

export function slugify(texto: string): string {
  return semAcentos(texto)
    .replace(/\+/g, ' plus ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Texto de busca: sem acento, minúsculo e sem espaços ("Galaxy A15" → "galaxya15", "S8+" → "s8plus"). */
export function chaveBusca(texto: string): string {
  return semAcentos(texto)
    .replace(/\+/g, 'plus')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

// Outros nomes pelos quais o cliente procura a marca.
const APELIDOS_MARCA: Record<string, string> = { iphone: 'apple' };

/** Texto pesquisável de um aparelho: "iPhone 11" também é achado por "Apple". */
export function chaveAparelho(nome: string, marca: string): string {
  return chaveBusca(`${nome} ${APELIDOS_MARCA[chaveBusca(marca)] ?? ''}`);
}

// Palavras que não ajudam a achar o modelo: "A14 5G" acha o "Galaxy A14".
const PALAVRAS_IGNORADAS = new Set(['5g', '4g', 'lte', 'celular', 'smartphone']);

/** Divide o que o cliente digitou em partes pesquisáveis. */
export function termosBusca(texto: string): string[] {
  return texto
    .split(/\s+/)
    .map(chaveBusca)
    .filter((p) => p && !PALAVRAS_IGNORADAS.has(p));
}

/** "iPhone 11" com a marca "iPhone" fica "iPhone 11"; "Galaxy A15" com "Samsung" fica "Samsung Galaxy A15". */
export function nomeAparelho(marca: string, modelo: string): string {
  return modelo.toLowerCase().startsWith(marca.toLowerCase()) ? modelo : `${marca} ${modelo}`;
}

export const ordenarNomes = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' }).compare;

/** Item do orçamento para aparelho fora da lista, com o preço de "Outras marcas". */
export const SLUG_OUTRO = '_outro';
