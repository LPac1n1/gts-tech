// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

export default defineConfig({
  site: 'https://assistenciagstech.com.br',
  adapter: cloudflare({
    // As fotos já entram otimizadas em public/img; não precisa de serviço de imagens.
    imageService: 'passthrough',
  }),
  // O carrinho fica no navegador do cliente; sessões no servidor não são usadas.
  session: false,
  security: {
    checkOrigin: true,
  },
  trailingSlash: 'never',
  build: {
    format: 'file',
  },
});
