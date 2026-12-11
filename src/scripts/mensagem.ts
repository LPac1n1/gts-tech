import { formatarPreco } from '../lib/formato';
import { nomesServico } from '../lib/negocio';
import type { ItemOrcamento } from './orcamento';

export type Atendimento = 'retirada' | 'cliente-leva';

export interface DadosCliente {
  nome: string;
  endereco: string;
  complemento: string;
  bairro: string;
  cidade: string;
  atendimento: Atendimento;
}

export const nomesAtendimento: Record<Atendimento, string> = {
  retirada: 'Retirada e entrega',
  'cliente-leva': 'Vou levar o aparelho',
};

export function tituloItem(item: ItemOrcamento): string {
  const base = nomesServico[item.servico];
  return item.opcao ? `${base} (${item.opcao})` : base;
}

export function subtotal(item: ItemOrcamento): number | null {
  return item.valor === null ? null : item.valor * item.quantidade;
}

export function resumoTotal(itens: ItemOrcamento[]): { total: number; aConfirmar: number } {
  let total = 0;
  let aConfirmar = 0;
  for (const item of itens) {
    const valor = subtotal(item);
    if (valor === null) aConfirmar++;
    else total += valor;
  }
  return { total, aConfirmar };
}

const linha = (texto: string) => texto.replace(/\s+/g, ' ').trim();

/** Texto que vai pronto para o WhatsApp da GTS Tech. */
export function montarMensagem(itens: ItemOrcamento[], cliente: DadosCliente): string {
  const endereco = [linha(cliente.endereco), linha(cliente.complemento)].filter(Boolean).join(', ');
  const local = [linha(cliente.bairro), linha(cliente.cidade)].filter(Boolean).join(', ');

  const partes: string[] = [
    '*Solicitação de orçamento — GTS Tech*',
    '',
    `*Nome:* ${linha(cliente.nome)}`,
    `*Endereço:* ${endereco}${local ? ` — ${local}` : ''}`,
    `*Atendimento:* ${nomesAtendimento[cliente.atendimento]}`,
    '',
    '*Serviços solicitados:*',
  ];

  itens.forEach((item, i) => {
    partes.push('', `${i + 1}. ${tituloItem(item)}`, `Aparelho: ${linha(item.aparelho)}`);
    if (item.descricao) partes.push(`Problema: ${linha(item.descricao)}`);
    if (item.quantidade > 1) partes.push(`Quantidade: ${item.quantidade}`);
    const valor = subtotal(item);
    if (valor === null) {
      partes.push(item.servico === 'outro' ? 'Valor: a avaliar' : 'Valor: a confirmar');
    } else if (item.quantidade > 1 && item.valor !== null) {
      partes.push(`Valor estimado: ${formatarPreco(valor)} (${formatarPreco(item.valor)} cada)`);
    } else {
      partes.push(`Valor estimado: ${formatarPreco(valor)}`);
    }
  });

  const { total, aConfirmar } = resumoTotal(itens);
  partes.push('');
  if (total > 0) {
    partes.push(`*Valor total estimado: ${formatarPreco(total)}*`);
    if (aConfirmar > 0) partes.push('_Mais os itens com valor a avaliar._');
  } else {
    partes.push('*Valor total:* a avaliar no atendimento');
  }
  partes.push('', '_Valores estimados pelo site, sujeitos à confirmação no atendimento._');

  return partes.join('\n');
}
