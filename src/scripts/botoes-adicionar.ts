import { adicionarItem, mostrarAviso, type TipoServico } from './orcamento';
import { chaveBusca, SLUG_OUTRO } from '../lib/formato';

// Qualquer botão com data-adicionar coloca o serviço no orçamento.
document.addEventListener('click', (evento) => {
  const botao = (evento.target as Element | null)?.closest<HTMLButtonElement>('button[data-adicionar]');
  if (!botao) return;

  const { servico, slug, aparelho, opcao, valor } = botao.dataset;
  if (!servico || !slug || !aparelho) return;

  const valorNumero = valor ? Number(valor) : null;
  // Aparelhos fora da lista dividem o mesmo slug; o nome digitado separa um do outro.
  const chave = slug === SLUG_OUTRO ? `${slug}:${chaveBusca(aparelho)}` : slug;
  const ok = adicionarItem({
    id: `${servico}:${chave}:${opcao ?? ''}`,
    servico: servico as TipoServico,
    slug,
    aparelho,
    opcao: opcao || undefined,
    valor: valorNumero !== null && Number.isFinite(valorNumero) ? valorNumero : null,
  });

  if (!ok) {
    mostrarAviso('Seu orçamento já tem muitos itens. Finalize este antes de adicionar mais.');
    return;
  }

  const textoOriginal = botao.dataset.textoOriginal ?? botao.innerHTML;
  botao.dataset.textoOriginal = textoOriginal;
  botao.classList.add('btn-adicionado');
  botao.textContent = 'Adicionado ✓';
  window.setTimeout(() => {
    botao.classList.remove('btn-adicionado');
    botao.innerHTML = textoOriginal;
  }, 2200);

  mostrarAviso(`${aparelho} adicionado ao orçamento.`);
});
