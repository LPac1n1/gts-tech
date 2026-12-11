# GTS Tech · site da assistência técnica

Site da **GTS Tech**, assistência técnica de celulares na Zona Leste de São Paulo:
**<https://assistenciagstech.com.br>**

O cliente pesquisa o modelo do celular, vê o preço da troca de tela ou de bateria, monta um orçamento e envia tudo pelo
WhatsApp com a mensagem pronta. A loja atualiza aparelhos e preços num painel com senha, sem mexer no código. O site
roda no plano grátis da Cloudflare.

## Sumário

- [O que o site faz](#o-que-o-site-faz)
- [Tecnologias](#tecnologias)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Rodar no computador](#rodar-no-computador)
- [Comandos](#comandos)
- [Senhas e variáveis](#senhas-e-variáveis)
- [Como os preços funcionam](#como-os-preços-funcionam)
- [Painel administrativo](#painel-administrativo)
- [Onde mudar cada coisa](#onde-mudar-cada-coisa)
- [Banco de dados](#banco-de-dados)
- [Publicação na Cloudflare](#publicação-na-cloudflare)
- [Limites do plano grátis e desempenho](#limites-do-plano-grátis-e-desempenho)
- [Logo e identidade visual](#logo-e-identidade-visual)
- [SEO](#seo)
- [Solução de problemas](#solução-de-problemas)

## O que o site faz

- **Catálogo de troca de tela e de bateria** com busca por marca e modelo. A busca entende variações como "S8+" e
  "S8 Plus", "Apple 11" para o iPhone 11 e "A14 5G" para o Galaxy A14.
- **Página própria para cada aparelho** (`/aparelho/<modelo>`), com os preços de tela e de bateria.
- **Celular de outra marca:** quem não acha o aparelho na lista vê um preço de referência, escreve a marca e o modelo e
  adiciona ao orçamento.
- **Carrinho de orçamento** guardado só no navegador do cliente. No fim, o site abre o WhatsApp da loja com a mensagem
  pronta: aparelhos, serviços, valores, nome, bairro e se o cliente quer retirada ou vai levar o aparelho. Nada de
  dados pessoais é salvo no servidor.
- **Outros serviços:** o cliente escreve o modelo e o problema (ex.: "parou de carregar") e adiciona ao orçamento, com
  preço a confirmar.
- **Painel `/admin`** com senha para cadastrar aparelhos, tabelas de preço e marcas.
- **SEO:** sitemap gerado do banco, endereço canônico em cada página, dados estruturados de empresa local e imagem de
  compartilhamento para WhatsApp e redes sociais.

### Páginas

| Endereço | O que é | Gerada |
| --- | --- | --- |
| `/` | Página inicial, como funciona, atendimento, dúvidas | no build |
| `/servicos` | Lista de serviços | no build |
| `/troca-de-tela`, `/troca-de-bateria` | Catálogo com busca e preços | a cada acesso (banco) |
| `/aparelho/<modelo>` | Preços de um aparelho | a cada acesso (banco) |
| `/outros-servicos` | Pedido de outros reparos, que entra no orçamento | no build |
| `/orcamento` | Carrinho e envio pelo WhatsApp | no build (os preços se atualizam por `/api/precos.json`) |
| `/api/precos.json` | Preços atuais, usados pelo carrinho | a cada acesso (banco) |
| `/sitemap.xml` | Mapa do site para o Google | a cada acesso (banco) |
| `/admin` | Painel com senha | a cada acesso |

As páginas geradas no build são arquivos fixos: a Cloudflare as entrega direto, sem limite e sem gastar processamento.

## Tecnologias

| Parte | Tecnologia |
| --- | --- |
| Site | [Astro](https://astro.build) 7, com o adaptador `@astrojs/cloudflare` |
| Hospedagem | [Cloudflare Workers](https://developers.cloudflare.com/workers/) (plano Free) com arquivos estáticos |
| Banco | [Cloudflare D1](https://developers.cloudflare.com/d1/) (SQLite) |
| Linguagem | TypeScript |
| Ferramenta da Cloudflare | [Wrangler](https://developers.cloudflare.com/workers/wrangler/) 4 |
| Fonte | Manrope (via `@fontsource-variable/manrope`, servida pelo próprio site) |

Não há framework de interface no navegador: os scripts são TypeScript simples, carregados só nas páginas que precisam.

## Estrutura do projeto

```text
├── db/migrations/        estrutura e dados iniciais do banco (D1)
├── design/               arte original da logo e o gerador das versões do site
├── public/               arquivos servidos como estão: ícones, fotos, robots.txt
│   └── img/
├── src/
│   ├── components/       partes das páginas (cabeçalho, rodapé, busca do catálogo…)
│   │   └── admin/        formulários do painel
│   ├── layouts/          Base.astro (site) e Admin.astro (painel)
│   ├── lib/              catálogo e banco, login, formatação, dados da loja
│   ├── pages/            cada arquivo é um endereço do site
│   ├── scripts/          código do navegador: carrinho e mensagem do WhatsApp
│   ├── styles/           estilos globais
│   └── middleware.ts     protege o /admin e põe os cabeçalhos de segurança
├── astro.config.mjs      configuração do Astro (endereço do site, adaptador)
├── wrangler.jsonc        configuração da Cloudflare (Worker, banco, domínio)
└── .dev.vars.example     modelo das senhas para rodar no computador
```

Arquivos mais importantes em `src/lib`:

| Arquivo | Para quê |
| --- | --- |
| `negocio.ts` | Dados da loja: WhatsApp, horário, bairros, garantia, prazo, CNPJ, Instagram |
| `catalogo.ts` | Leitura e gravação do catálogo no banco, com cache de 1 minuto |
| `html-catalogo.ts` | Monta a lista de aparelhos do catálogo (leve, para o limite do plano grátis) |
| `formato.ts` | Preços em reais, endereços (slug), busca e nomes de aparelhos |
| `form-aparelho.ts` | Leitura e validação dos formulários do painel |
| `auth.ts` | Login do painel: senha, cookie assinado e limite de tentativas |

## Rodar no computador

Precisa do [Node.js](https://nodejs.org) 22.23.4 ou mais novo (o Astro 7 exige) e do Git.

```bash
git clone https://github.com/LPac1n1/gts-tech.git
cd gts-tech
npm install
cp .dev.vars.example .dev.vars        # depois troque os valores dentro dele
npm run db:migrate:local              # cria o banco local com marcas, tabelas de preço e aparelhos
npm run dev                           # abre em http://localhost:4321
```

No Windows (PowerShell), troque o `cp` por `Copy-Item .dev.vars.example .dev.vars`.

O painel fica em `http://localhost:4321/admin`, com a senha `ADMIN_PASSWORD` do `.dev.vars`.

O banco local fica em `.wrangler/` e não interfere no banco do site no ar. Para ver o site como ele roda na Cloudflare
(mesmo motor, mais lento para atualizar), use `npm run build` e depois `npm run preview`.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Site no computador, atualizando a cada mudança no código |
| `npm run build` | Gera o site final em `dist/` |
| `npm run preview` | Abre o site gerado no build, no mesmo motor da Cloudflare |
| `npm run deploy` | Gera o site e publica na Cloudflare |
| `npm run db:migrate:local` | Aplica as migrações no banco do computador |
| `npm run db:migrate:remote` | Aplica as migrações no banco do site no ar |

## Senhas e variáveis

| Nome | Para quê |
| --- | --- |
| `ADMIN_PASSWORD` | Senha do painel `/admin`. Use uma senha longa. |
| `SESSION_SECRET` | Texto aleatório com **pelo menos 32 caracteres**, usado para assinar o login do painel |

- **No computador:** ficam no arquivo `.dev.vars`, que não vai para o Git.
- **No site no ar:** ficam guardadas na Cloudflare. Para cadastrar ou trocar (o terminal pede o valor):
  ```bash
  npx wrangler secret put ADMIN_PASSWORD
  npx wrangler secret put SESSION_SECRET
  ```
- Para gerar um `SESSION_SECRET`:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
  ```
- Trocar qualquer um dos dois desconecta todos os logins abertos do painel.

Nunca coloque senhas no código nem neste repositório.

## Como os preços funcionam

- **Tabelas de preço** (`/admin/tabelas`): cada família de aparelhos tem a sua, com as opções e os valores. Exemplo:
  "Samsung · Linha A" com LCD R$ 135 e OLED R$ 210. Há tabelas de tela (por família) e de bateria (por marca, com as
  opções Econômica e Superior).
- **Aparelhos** (`/admin`): cada modelo segue uma tabela de tela e uma de bateria. Mudou o preço da família? Edite a
  tabela, e todos os aparelhos dela mudam juntos.
- **Preço próprio:** se um modelo não segue a tabela, preencha "Preço diferente só para este aparelho" na edição dele.
  Esses valores substituem todos os da tabela, só para aquele serviço.
- **Outras marcas:** a tabela sem marca ("Outras marcas · Aparelhos Android") aparece quando o cliente não acha o
  aparelho na busca.
- **Sem preço:** tabela sem nenhum valor (por exemplo, iPhone 18, ainda sem peça) faz o site mostrar "Preço a
  confirmar". O cliente ainda pode adicionar o serviço ao orçamento.
- **Valores em centavos:** no banco, R$ 135,00 é guardado como `13500`.

O site guarda o catálogo na memória por até 1 minuto. Uma mudança feita no painel aparece no site em até 1 minuto.

O catálogo inicial (7 marcas, 27 tabelas e 400 aparelhos) veio da tabela de preços de referência da loja de dez/2026 e é
criado pela migração `db/migrations/0003_catalogo_inicial.sql`.

## Painel administrativo

Endereço: `/admin`. Entra com a senha `ADMIN_PASSWORD`; o login dura 7 dias. Depois de 5 senhas erradas em 15 minutos, o
painel bloqueia novas tentativas por 15 minutos.

| Tela | O que dá para fazer |
| --- | --- |
| **Aparelhos** (`/admin`) | Buscar, cadastrar e editar aparelhos; escolher as tabelas de tela e de bateria; dar preço próprio; ocultar do site |
| **Tabelas de preço** (`/admin/tabelas`) | Criar, editar e excluir tabelas; ver quais aparelhos usam cada uma |
| **Marcas** (`/admin/marcas`) | Cadastrar, renomear, ordenar e excluir marcas |

- Ao cadastrar um aparelho, se a marca tiver só uma tabela de tela ou de bateria, ela já vem escolhida.
- Uma tabela só pode ser excluída quando nenhum aparelho a usa. Uma marca, quando não tem aparelhos nem tabelas.
- Aparelho oculto some do site, mas continua no painel.

## Onde mudar cada coisa

| O quê | Onde |
| --- | --- |
| Preços, aparelhos, tabelas e marcas | Painel `/admin` (não precisa de código) |
| WhatsApp, horário, bairros, garantia, prazo, pagamento, CNPJ, Instagram | `src/lib/negocio.ts` |
| Textos da página inicial e perguntas frequentes | `src/pages/index.astro` |
| Textos das páginas de troca de tela e de bateria | `src/pages/troca-de-tela.astro` e `src/pages/troca-de-bateria.astro` |
| Texto da mensagem do WhatsApp | `src/scripts/mensagem.ts` |
| Cores e estilos gerais | `src/styles/global.css` (variáveis no topo) |
| Logo, ícones e imagem de compartilhamento | Veja [Logo e identidade visual](#logo-e-identidade-visual) |
| Fotos | `public/img` |
| Domínio do site | `site` em `astro.config.mjs` e em `src/lib/negocio.ts`, `public/robots.txt` e `routes` em `wrangler.jsonc` |

Depois de mudar o código, publique com `npm run deploy`.

## Banco de dados

Banco D1 chamado `gts-tech` (o id está no `wrangler.jsonc`). As tabelas:

| Tabela | Conteúdo |
| --- | --- |
| `marcas` | Marcas e a ordem em que aparecem |
| `modelos` | Aparelhos: marca, nome, endereço (slug), visível ou oculto e as tabelas de tela e de bateria |
| `tabelas` | Tabelas de preço: serviço (tela ou bateria), marca (vazia = outras marcas), nome e ordem |
| `tabela_precos` | Opções e valores de cada tabela (ex.: LCD 13500) |
| `precos` | Preços próprios de um aparelho, quando ele não segue a tabela |
| `login_tentativas` | Tentativas erradas de login, para o bloqueio de 15 minutos |

### Mudar a estrutura do banco

Crie um arquivo novo em `db/migrations` com o próximo número (ex.: `0004_descricao.sql`). Teste com
`npm run db:migrate:local` e aplique no site no ar com `npm run db:migrate:remote`. **Nunca edite uma migração que já
foi aplicada.** Para mudar só preços e aparelhos, use o painel, não uma migração.

### Cópia de segurança

- **Exportar o banco do site no ar** para um arquivo:
  ```bash
  npx wrangler d1 export gts-tech --remote --output=backup-gts-tech.sql
  ```
  O arquivo pode ter dados da loja: guarde fora do repositório.
- **Voltar no tempo:** o D1 guarda o histórico dos últimos 7 dias no plano Free
  ([Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)). Para restaurar um momento (apaga o que
  veio depois; o comando pede confirmação):
  ```bash
  npx wrangler d1 time-travel restore gts-tech --timestamp=<data em formato Unix ou ISO>
  ```

## Publicação na Cloudflare

### Situação atual

| Item | Valor |
| --- | --- |
| Endereço | <https://assistenciagstech.com.br> e `www.assistenciagstech.com.br` |
| Worker | `gts-tech` |
| Banco D1 | `gts-tech` |
| Endereço `workers.dev` | Desligado, para o site não aparecer duplicado no Google |
| DNS do domínio | Na Cloudflare (o domínio é registrado no Registro.br) |

### Publicar uma nova versão

```bash
npx wrangler login        # só na primeira vez, com a conta Cloudflare da loja
npm run deploy
```

Se a mudança tiver uma migração nova, rode `npm run db:migrate:remote` **antes** do `npm run deploy`.

### Publicação automática pelo GitHub (opcional)

Com isso, cada envio para o branch principal do GitHub vai para o ar sozinho.

1. No painel da Cloudflare: **Workers & Pages** → `gts-tech` → **Settings** → **Builds** → **Connect** e escolha este
   repositório.
2. Comando de build: `npm run build`. Comando de deploy: `npx wrangler deploy`.
3. O nome do Worker no painel (`gts-tech`) precisa ser igual ao `name` do `wrangler.jsonc`.

O plano Free inclui 3.000 minutos de build por mês. As migrações do banco **não** rodam sozinhas: aplique com
`npm run db:migrate:remote` antes de enviar o código que depende delas.

### Montar tudo do zero (outra conta Cloudflare)

1. Crie a conta em <https://dash.cloudflare.com/sign-up> e entre pelo terminal com `npx wrangler login`.
2. Crie o banco com `npx wrangler d1 create gts-tech` e copie o `database_id` que aparecer para o `wrangler.jsonc`.
3. Carregue o catálogo com `npm run db:migrate:remote`.
4. Publique com `npm run deploy`.
5. Cadastre as senhas (veja [Senhas e variáveis](#senhas-e-variáveis)).
6. **Domínio:** na Cloudflare, use **Add a domain** com o plano **Free** e anote os 2 nameservers. No Registro.br,
   abra o domínio, vá em **DNS → Alterar servidores DNS** e troque pelos da Cloudflare. Quando o domínio aparecer como
   **Active**, rode `npm run deploy` de novo: os domínios já estão em `routes` no `wrangler.jsonc` e o HTTPS é
   automático.

## Limites do plano grátis e desempenho

| Limite (plano Free) | Como o site fica |
| --- | --- |
| 100 mil acessos por dia às páginas geradas a cada acesso | Páginas fixas, fotos e arquivos não contam |
| 10 ms de processamento por acesso | Veja abaixo |
| D1: 5 milhões de linhas lidas e 100 mil gravadas por dia | O site relê o catálogo no máximo 1 vez por minuto |
| D1: 500 MB por banco | O banco tem menos de 1 MB |

Se um limite diário estourar, nada é cobrado: o site mostra erro até o limite zerar, à meia-noite UTC (21h em
Brasília).

**Processamento:** as páginas de troca de tela e de bateria listam centenas de aparelhos. Para caber nos 10 ms:

- a lista é montada como texto (`src/lib/html-catalogo.ts`), não com componentes;
- a lista pronta fica guardada junto com o cache do catálogo (`memorizar` em `src/lib/catalogo.ts`) e é reaproveitada
  por até 1 minuto.

Medido na Cloudflare (dez/2026): de 2 a 9 ms por acesso. O primeiro acesso de um servidor novo da Cloudflare gasta
mais (de 14 a 39 ms), o que a Cloudflare tolera quando é eventual. Se mudar o catálogo ou a lista, confira o "CPU Time"
em **Workers & Pages → `gts-tech` → Observability**. Se aparecer o erro 1102, as páginas passaram do limite.

## Logo e identidade visual

- **Cores** (variáveis no topo de `src/styles/global.css`), tiradas da logo: azul `#0066FF`, azul claro `#3AA8FF`,
  prata `#C9CED8` e preto `#05070C`. O cabeçalho, o rodapé e o topo da página inicial são escuros, como a logo. As
  páginas de conteúdo são claras, para os preços ficarem fáceis de ler.
- **Arte original:** `design/logo-gts-tech-original.webp`.
- **Versões do site**, geradas da arte original:

  | Arquivo | Uso |
  | --- | --- |
  | `public/img/logo-gts-tech.webp` e `logo-gts-tech@3x.webp` | Marca do cabeçalho, sem o anel e sem fundo (só sobre fundo escuro) |
  | `public/img/logo-gts-tech-selo.webp` | Selo redondo do rodapé |
  | `public/favicon.ico`, `public/icone-192.png`, `public/apple-touch-icon.png` | Ícones da aba e da tela inicial do celular |
  | `public/img/compartilhar-gts-tech.jpg` | Imagem que aparece ao compartilhar o link (1200 × 630) |

- **Trocar a logo:** substitua a arte original (quadrada, fundo preto) e rode o gerador. Ele precisa do Python com o
  Pillow (`pip install pillow`):
  ```bash
  python design/gerar-logo.py design/logo-gts-tech-original.webp public
  ```
  O recorte da marca do cabeçalho foi ajustado para a logo atual (miolo do círculo). Com uma arte diferente, confira o
  resultado antes de publicar.

## SEO

- `/sitemap.xml` é gerado com todas as páginas e aparelhos visíveis. O `robots.txt` aponta para ele.
- Cada página tem endereço canônico sem `.html`, título, descrição e imagem de compartilhamento.
- A página inicial tem dados estruturados de empresa local (endereço, bairros atendidos e horário).
- O painel não é indexado (`noindex`).

Depois de publicar no domínio:

- **Google Search Console:** adicione o domínio (com o DNS na Cloudflare, a verificação é quase automática) e envie
  `https://assistenciagstech.com.br/sitemap.xml`.
- **Perfil da Empresa no Google:** coloque o endereço do site no campo "Site".

## Solução de problemas

| Problema | O que fazer |
| --- | --- |
| Catálogo mostra "Não conseguimos carregar os preços" | O banco não respondeu ou passou do limite diário. Veja os registros em **Observability**. No computador, rode `npm run db:migrate:local`. |
| Painel não aceita a senha certa | Confira se `ADMIN_PASSWORD` e `SESSION_SECRET` estão cadastrados (`npx wrangler secret list`) e se o `SESSION_SECRET` tem pelo menos 32 caracteres. |
| "Muitas tentativas erradas" no painel | Espere 15 minutos. |
| Mudança no painel não aparece no site | Espere até 1 minuto (cache do catálogo). |
| Erro 1102 da Cloudflare | Uma página passou do limite de processamento. Veja [Limites do plano grátis](#limites-do-plano-grátis-e-desempenho). |
| Banco local vazio depois de trocar o `database_id` | O banco local é separado por id. Rode `npm run db:migrate:local`. |
| Link compartilhado no WhatsApp com imagem antiga | O WhatsApp guarda a prévia por um tempo; links novos já saem com a imagem atual. |
| `astro check` não roda | Ele ainda não aceita o TypeScript 7 usado no projeto. Use `npm run build` para conferir. |

## Direitos

Projeto da GTS Tech. Todos os direitos reservados. A marca, a logo e as fotos da GTS Tech não podem ser usadas por
terceiros sem autorização.
