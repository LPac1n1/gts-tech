import type { APIRoute } from 'astro';
import { listarAtivos, precosGerais } from '../../lib/catalogo';
import { SLUG_OUTRO } from '../../lib/formato';

export const prerender = false;

// Preços atuais, usados pelo carrinho para atualizar valores guardados no navegador.
export const GET: APIRoute = async () => {
  try {
    const [aparelhos, geral] = await Promise.all([listarAtivos(), precosGerais()]);
    const mapa: Record<string, { nome?: string; tela: unknown[]; bateria: unknown[] }> = Object.fromEntries(
      aparelhos.map((a) => [a.slug, { nome: a.nome, tela: a.tela, bateria: a.bateria }]),
    );
    // Aparelhos fora da lista: sem nome, para o carrinho manter o que o cliente digitou.
    mapa[SLUG_OUTRO] = { tela: geral.tela, bateria: geral.bateria };
    return Response.json(
      { aparelhos: mapa },
      { headers: { 'Cache-Control': 'public, max-age=60' } },
    );
  } catch (erro) {
    console.error('Erro ao listar preços', erro);
    return Response.json({ erro: 'indisponivel' }, { status: 503 });
  }
};
