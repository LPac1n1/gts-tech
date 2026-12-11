import { defineMiddleware } from 'astro:middleware';

const CABECALHOS_SEGURANCA: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

function ehAreaAdmin(caminho: string): boolean {
  return caminho === '/admin' || caminho.startsWith('/admin/');
}

export const onRequest = defineMiddleware(async (contexto, next) => {
  const { pathname } = contexto.url;
  contexto.locals.admin = false;

  // Páginas geradas no build não passam por aqui em produção; só as dinâmicas.
  if (!contexto.isPrerendered && ehAreaAdmin(pathname)) {
    const { COOKIE_ADMIN, tokenValido } = await import('./lib/auth');
    contexto.locals.admin = await tokenValido(contexto.cookies.get(COOKIE_ADMIN)?.value);

    const paginaPublica = pathname === '/admin/login';
    if (!contexto.locals.admin && !paginaPublica) {
      return contexto.redirect('/admin/login', 303);
    }
  }

  const resposta = await next();

  if (!contexto.isPrerendered) {
    try {
      for (const [nome, valor] of Object.entries(CABECALHOS_SEGURANCA)) resposta.headers.set(nome, valor);
      if (ehAreaAdmin(pathname)) {
        resposta.headers.set('Cache-Control', 'no-store');
        resposta.headers.set('X-Robots-Tag', 'noindex, nofollow');
      }
    } catch {
      // Algumas respostas (redirecionamentos) têm cabeçalhos imutáveis.
    }
  }
  return resposta;
});
