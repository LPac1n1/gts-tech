# Site da GTS Tech

Site da assistência técnica GTS Tech: catálogo de troca de tela e bateria com preços, carrinho de orçamento e envio
pelo WhatsApp. Os preços ficam num banco de dados e são editados no painel `/admin`, sem mexer no código.

- **Framework:** Astro 7, rodando em Cloudflare Workers (plano grátis)
- **Banco:** Cloudflare D1 (SQLite), tabelas em `db/migrations`
- **Carrinho:** guardado no navegador do cliente; nada de dados pessoais é salvo no servidor

## Rodar no computador

```bash
npm install
cp .dev.vars.example .dev.vars        # e troque os valores
npm run db:migrate:local              # cria o banco local com as marcas, tabelas de preço e aparelhos
npm run dev                           # http://localhost:4321
```

O painel fica em `http://localhost:4321/admin` (senha = `ADMIN_PASSWORD` do `.dev.vars`).

## Como os preços funcionam

- **Tabelas de preço** (`/admin/tabelas`): cada família tem a sua, com as opções e valores (ex.: "Samsung · Linha A":
  LCD R$ 135, OLED R$ 210). Há tabelas de tela (por família) e de bateria (por marca: econômica e superior).
- **Aparelhos** (`/admin`): cada modelo aponta para uma tabela de tela e uma de bateria. Mudou o preço da família? Edite
  a tabela, e todos os aparelhos dela mudam juntos.
- **Preço próprio**: se um modelo não segue a tabela, preencha "Preço diferente só para este aparelho" na edição dele.
  Esses valores substituem todos os da tabela para aquele serviço.
- **Outras marcas**: a tabela sem marca ("Outras marcas · Aparelhos Android") aparece quando o cliente não acha o
  aparelho na busca. Ele escreve a marca e o modelo e adiciona ao orçamento com esse preço de referência.
- Tabela sem nenhum preço (ex.: iPhone 18, ainda sem peça) faz o site mostrar "Preço a confirmar".

O catálogo inicial (7 marcas, 27 tabelas e 400 aparelhos) veio da "Tabela Base para Orçamento Online" de dez/2026 e é
criado pela migração `db/migrations/0003_catalogo_inicial.sql`.

## Onde mudar cada coisa

| O quê | Onde |
| --- | --- |
| Preços, aparelhos, tabelas e marcas | Painel `/admin` (não precisa de código) |
| WhatsApp, horário, bairros, garantia, prazo, CNPJ, Instagram | `src/lib/negocio.ts` |
| Textos da página inicial e perguntas frequentes | `src/pages/index.astro` |
| Cores e estilos gerais | `src/styles/global.css` (variáveis no topo, tiradas da logo: azul `#0066FF`, prata e preto) |
| Logo | Arte original em `design/logo-gts-tech-original.webp`; as versões do site (cabeçalho, selo do rodapé, ícones e imagem de compartilhamento) saem dela com `python design/gerar-logo.py design/logo-gts-tech-original.webp public` |
| Fotos | `public/img` |
| Texto da mensagem do WhatsApp | `src/scripts/mensagem.ts` |

## Colocar no ar (primeira vez)

Tudo no plano grátis (Free) da Cloudflare. O único custo é o domínio `.com.br`, opcional e pago por ano no
Registro.br. Crie a conta com o e-mail da GTS Tech, para o site ficar no nome da loja.

> **Já feito (07/12/2026):** passos 0 a 4 e o domínio. O banco `gts-tech` foi criado (id no `wrangler.jsonc`) e o site
> está em <https://assistenciagstech.com.br> (e `www`). Para publicar uma nova versão, basta `npm run deploy`.

0. **Criar a conta** em <https://dash.cloudflare.com/sign-up> (e-mail e senha) e confirmar o e-mail.
1. **Entrar na Cloudflare pelo terminal** (abre o navegador para autorizar):
   ```bash
   npx wrangler login
   ```
2. **Criar o banco de produção** e copiar o `database_id` que aparecer para o `wrangler.jsonc`, no lugar dos zeros:
   ```bash
   npx wrangler d1 create gts-tech
   ```
3. **Carregar o catálogo no banco de produção** (marcas, tabelas de preço e os 400 aparelhos):
   ```bash
   npm run db:migrate:remote
   ```
4. **Publicar o site**:
   ```bash
   npm run deploy
   ```
   O endereço provisório aparece no final (algo como `gts-tech.<sua-conta>.workers.dev`).
5. **Cadastrar a senha do painel** (o terminal pede o valor; não fica no código):
   ```bash
   npx wrangler secret put ADMIN_PASSWORD
   npx wrangler secret put SESSION_SECRET
   ```
   Para gerar um `SESSION_SECRET` aleatório:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```
6. **Conferir os preços** em `/admin` e ajustar o que precisar.

### Limites do plano grátis

- **100 mil acessos por dia** às páginas montadas na hora (catálogo, aparelhos, painel). Páginas fixas, fotos e
  arquivos não contam e não têm limite.
- **10 ms de processamento por acesso.** As páginas de troca de tela e de bateria gastam cerca de 5 ms porque a lista
  de aparelhos é montada como texto (`src/lib/html-catalogo.ts`). Se mudar essa lista, confira o "CPU Time" nos
  registros do Worker (painel da Cloudflare → Worker `gts-tech` → **Observability**).
- **Banco:** 5 milhões de linhas lidas e 100 mil gravadas por dia, até 500 MB. O site relê o catálogo no máximo uma vez
  por minuto, e o banco tem menos de 1 MB.
- Se um limite diário estourar, nada é cobrado: o site mostra erro até o limite zerar, à meia-noite UTC (21h em
  Brasília).

### Publicação automática pelo GitHub (opcional, recomendado)

Com o código num repositório do GitHub: no painel da Cloudflare, abra o Worker `gts-tech` → **Settings → Builds →
Connect** e escolha o repositório. Comando de build: `npm run build`; comando de deploy: `npx wrangler deploy`.
A partir daí, cada alteração enviada ao GitHub vai para o ar sozinha.

### Ligar o domínio `assistenciagstech.com.br`

1. Na Cloudflare: **Add a domain** → `assistenciagstech.com.br` → plano **Free**. Ela mostra 2 nameservers.
2. No Registro.br: domínio → **DNS → Alterar servidores DNS** → coloque os 2 nameservers da Cloudflare.
   A troca leva de minutos a algumas horas.
3. Quando a Cloudflare mostrar o domínio como **Active**, rode `npm run deploy`: os domínios já estão em `routes` no
   `wrangler.jsonc` e o HTTPS é automático. O endereço `workers.dev` fica desligado para não duplicar o site.

### Depois de no ar

- **Google Search Console:** adicione o domínio (a verificação por DNS é quase automática com a Cloudflare) e envie
  `https://assistenciagstech.com.br/sitemap.xml`.
- **Perfil da Empresa no Google:** coloque o endereço do site no campo "Site".

## Mudanças futuras no banco

Crie um arquivo novo em `db/migrations` com o próximo número (ex.: `0004_descricao.sql`) e rode `npm run db:migrate:local` para testar e
`npm run db:migrate:remote` para aplicar em produção. Nunca edite uma migração que já foi aplicada.
