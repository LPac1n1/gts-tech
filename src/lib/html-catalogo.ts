import type { Aparelho, Servico } from './catalogo';
import { chaveAparelho, formatarPreco } from './formato';

// A lista do catálogo tem centenas de aparelhos. Montada como texto, ela gasta uma fração do processamento que os
// componentes Astro gastariam e cabe no limite do plano grátis da Cloudflare (10 ms de processamento por acesso).
// Os estilos ficam em src/styles/opcoes.css (opções de preço) e em BuscaCatalogo.astro (cartões da lista).

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Protege texto para entrar no HTML, dentro ou fora de atributos. */
export const esc = (texto: string | number): string => String(texto).replace(/[&<>"']/g, (c) => ESCAPES[c]);

// Poucos valores diferentes se repetem em centenas de aparelhos: formata cada um uma vez só.
const precosFormatados = new Map<number, string>();
function preco(centavos: number): string {
  let texto = precosFormatados.get(centavos);
  if (texto === undefined) {
    texto = formatarPreco(centavos);
    precosFormatados.set(centavos, texto);
  }
  return texto;
}

// O mesmo SVG que <Icone nome="mais" tamanho={18} /> gera.
const ICONE_MAIS =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14"/></svg>';

/** Opções de preço de um serviço do aparelho, cada uma com o botão de adicionar ao orçamento. */
export function htmlOpcoes(aparelho: Aparelho, servico: Servico): string {
  const opcoes = aparelho[servico];
  const nomeBase = servico === 'tela' ? 'Tela' : 'Bateria';
  const nomeServico = servico === 'tela' ? 'Troca de tela' : 'Troca de bateria';
  const minusculo = nomeServico.toLowerCase();
  const dados = `data-adicionar data-servico="${servico}" data-slug="${esc(aparelho.slug)}" data-aparelho="${esc(aparelho.nome)}"`;

  if (opcoes.length === 0) {
    const rotulo = esc(`Adicionar ${minusculo} do ${aparelho.nome} ao orçamento, com preço a confirmar`);
    return (
      `<ul class="opcoes"><li class="opcao"><span class="tipo">${nomeServico}</span>` +
      `<span class="valor consulta">Preço a confirmar</span>` +
      `<button type="button" class="btn btn-secundario btn-pequeno" ${dados} data-valor="" aria-label="${rotulo}">` +
      `${ICONE_MAIS} Adicionar</button></li></ul>`
    );
  }

  let html = '<ul class="opcoes">';
  for (const o of opcoes) {
    const tipo = o.opcao ? `${nomeBase} ${o.opcao}` : nomeServico;
    const rotulo = esc(`Adicionar ${minusculo}${o.opcao ? ` ${o.opcao}` : ''} do ${aparelho.nome} ao orçamento`);
    html +=
      `<li class="opcao"><span class="tipo">${esc(tipo)}</span><strong class="valor">${preco(o.valor)}</strong>` +
      `<button type="button" class="btn btn-primario btn-pequeno" ${dados} data-opcao="${esc(o.opcao)}" ` +
      `data-valor="${o.valor}" aria-label="${rotulo}">${ICONE_MAIS} Adicionar</button></li>`;
  }
  return `${html}</ul>`;
}

/** Cartões da lista de busca do catálogo (o conteúdo de <ul class="lista">). */
export function htmlListaAparelhos(aparelhos: Aparelho[], servico: Servico): string {
  let html = '';
  for (const a of aparelhos) {
    html +=
      `<li class="cartao aparelho" data-chave="${esc(chaveAparelho(a.nome, a.marca))}" data-marca="${esc(a.marca)}">` +
      `<a class="nome" href="/aparelho/${esc(a.slug)}">${esc(a.nome)}</a>${htmlOpcoes(a, servico)}</li>`;
  }
  return html;
}
