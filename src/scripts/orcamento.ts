// Carrinho de orçamento: fica só no navegador do cliente (localStorage).

export type TipoServico = 'tela' | 'bateria' | 'outro';

export interface ItemOrcamento {
  id: string;
  servico: TipoServico;
  aparelho: string;
  slug?: string;
  opcao?: string;
  /** Centavos; null = preço a confirmar no atendimento. */
  valor: number | null;
  quantidade: number;
  descricao?: string;
}

const CHAVE = 'gts-orcamento-v1';
const EVENTO = 'orcamento:mudou';
export const QUANTIDADE_MAXIMA = 10;
const MAX_ITENS = 30;

let memoria: ItemOrcamento[] = [];

function itemValido(x: unknown): x is ItemOrcamento {
  if (!x || typeof x !== 'object') return false;
  const i = x as Record<string, unknown>;
  return (
    typeof i.id === 'string' &&
    (i.servico === 'tela' || i.servico === 'bateria' || i.servico === 'outro') &&
    typeof i.aparelho === 'string' &&
    (i.valor === null || (typeof i.valor === 'number' && Number.isFinite(i.valor) && i.valor >= 0)) &&
    typeof i.quantidade === 'number' &&
    Number.isInteger(i.quantidade) &&
    i.quantidade >= 1
  );
}

export function lerItens(): ItemOrcamento[] {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return [];
    const dados: unknown = JSON.parse(bruto);
    return Array.isArray(dados)
      ? dados.filter(itemValido).map((i) => ({ ...i, quantidade: Math.min(i.quantidade, QUANTIDADE_MAXIMA) }))
      : [];
  } catch {
    return memoria;
  }
}

export function salvarItens(itens: ItemOrcamento[]): void {
  memoria = itens;
  try {
    localStorage.setItem(CHAVE, JSON.stringify(itens));
  } catch {
    // Navegação privada ou armazenamento cheio: segue só em memória.
  }
  window.dispatchEvent(new CustomEvent(EVENTO));
}

export function adicionarItem(novo: Omit<ItemOrcamento, 'quantidade'>): boolean {
  const itens = lerItens();
  const existente = itens.find((i) => i.id === novo.id);
  if (existente) {
    existente.quantidade = Math.min(existente.quantidade + 1, QUANTIDADE_MAXIMA);
    existente.valor = novo.valor;
  } else {
    if (itens.length >= MAX_ITENS) return false;
    itens.push({ ...novo, quantidade: 1 });
  }
  salvarItens(itens);
  return true;
}

export function alterarQuantidade(id: string, quantidade: number): void {
  const itens = lerItens();
  const item = itens.find((i) => i.id === id);
  if (!item) return;
  item.quantidade = Math.max(1, Math.min(quantidade, QUANTIDADE_MAXIMA));
  salvarItens(itens);
}

export function removerItem(id: string): void {
  salvarItens(lerItens().filter((i) => i.id !== id));
}

export function limparOrcamento(): void {
  salvarItens([]);
}

export function totalDeItens(itens = lerItens()): number {
  return itens.reduce((soma, i) => soma + i.quantidade, 0);
}

export function aoMudar(callback: () => void): void {
  window.addEventListener(EVENTO, callback);
  window.addEventListener('storage', (e) => {
    if (e.key === CHAVE) callback();
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) callback();
  });
}

export function atualizarContadores(): void {
  const total = totalDeItens();
  document.querySelectorAll<HTMLElement>('[data-contador-orcamento]').forEach((el) => {
    el.textContent = String(total);
    el.hidden = total === 0;
  });
  document.querySelectorAll<HTMLElement>('[data-rotulo-orcamento]').forEach((el) => {
    el.setAttribute(
      'aria-label',
      total === 0 ? 'Meu orçamento, vazio' : `Meu orçamento, ${total} ${total === 1 ? 'serviço' : 'serviços'}`,
    );
  });
}

let temporizador: number | undefined;

export function mostrarAviso(texto: string, comLink = true): void {
  let aviso = document.getElementById('aviso-flutuante');
  if (!aviso) {
    aviso = document.createElement('div');
    aviso.id = 'aviso-flutuante';
    aviso.className = 'aviso-flutuante';
    aviso.setAttribute('role', 'status');
    aviso.setAttribute('aria-live', 'polite');
    document.body.append(aviso);
  }
  aviso.replaceChildren();
  const span = document.createElement('span');
  span.textContent = texto;
  aviso.append(span);
  if (comLink) {
    const link = document.createElement('a');
    link.href = '/orcamento';
    link.textContent = 'Ver orçamento';
    aviso.append(link);
  }
  requestAnimationFrame(() => aviso.classList.add('visivel'));
  window.clearTimeout(temporizador);
  temporizador = window.setTimeout(() => aviso.classList.remove('visivel'), 4500);
}
