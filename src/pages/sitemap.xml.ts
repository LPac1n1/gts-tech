import type { APIRoute } from 'astro';
import { listarAtivos } from '../lib/catalogo';
import { negocio } from '../lib/negocio';

export const prerender = false;

const paginasFixas = ['/', '/servicos', '/troca-de-tela', '/troca-de-bateria', '/outros-servicos'];

export const GET: APIRoute = async ({ site }) => {
  const base = (site ?? new URL(negocio.site)).origin;
  let aparelhos: string[] = [];
  try {
    aparelhos = (await listarAtivos()).map((a) => `/aparelho/${a.slug}`);
  } catch (erro) {
    console.error('Erro ao montar o sitemap', erro);
  }
  const urls = [...paginasFixas, ...aparelhos]
    .map((caminho) => `  <url><loc>${base}${caminho === '/' ? '' : caminho}</loc></url>`)
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
};
