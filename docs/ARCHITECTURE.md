# ARCHITECTURE — Maneapp

> Fonte única de contexto técnico. Afirmações vêm do código; inferências estão marcadas
> **[HIPÓTESE]**.

## Stack
- **Framework**: TanStack Start (SSR + Server Functions) sobre **Vite 7** + **React 19**.
- **Roteamento**: TanStack Router (file-based, `src/routes`, gera `routeTree.gen.ts`).
- **Dados/estado**: TanStack React Query.
- **Estilo/UI**: Tailwind CSS v4 + componentes shadcn/Radix (`src/components/ui`), ícones `lucide-react`.
- **Backend (no mesmo app)**: Server Functions (`*.functions.ts`) e rotas de API (`src/routes/api`).
- **Banco/Auth**: **Supabase** (Postgres + Auth + RLS). Sem Storage (fotos não persistem).
- **IA**: **Anthropic Claude** via HTTP `POST /v1/messages` (modelo `claude-opus-4-8`).
- **Pagamento**: **Mercado Pago** Checkout Pro + webhook.
- **Validação**: Zod. **Build/config**: `@lovable.dev/vite-tanstack-config` (envolve Nitro/plugins).
- **Deploy**: **Vercel** (preset Nitro `vercel`, `maxDuration: 60` na função).
- **Linguagem**: TypeScript. **Gerenciador**: npm. **Scripts**: `dev`, `build`, `preview`, `lint`, `format`.

## Estrutura de pastas
```
src/
  routes/                 # Rotas (file-based). Páginas + API.
    __root.tsx            # Shell HTML, <head>, registra service worker (PWA)
    index.tsx             # Landing page de vendas
    comecar.tsx           # Cria conta + login (senha temporária) → /pagamento
    entrar.tsx            # Login de retorno por código OTP de e-mail
    pagamento.tsx         # Tela de pagamento (1º passo) → Mercado Pago
    quiz.tsx              # Questionário (gate: pago) + poll pós-pagamento
    upload-fotos.tsx      # 1 foto (memória) → /processamento
    processamento.tsx     # Dispara a IA (analisarCabelo) e mostra resultado
    cronograma.tsx        # [HIPÓTESE] rota legada/standalone de cronograma
    app.tsx               # Shell do app logado (MobileShell)
    app.index.tsx         # Aba "Hoje" (tarefas do dia)
    app.cronograma.tsx    # Aba "Cronograma" (semana completa)
    app.produtos.tsx      # Aba "Produtos"
    app.perfil.tsx        # Aba "Perfil" (avatar, nome, tema, sair)
    api/public/mercadopago.ts  # Webhook do Mercado Pago (GET/POST)
  lib/
    jornada.functions.ts        # iniciarJornada (cria user/perfil/análise + senha temp)
    quiz.functions.ts           # getMinhaAnalise, salvarRespostasQuiz
    pagamentos.functions.ts     # criarPagamento (cria preferência MP)
    analise.functions.ts        # analisarCabelo (serverFn que orquestra a IA)
    gerar-cronograma.server.ts  # gerarConteudoIA (Claude + retry + valida produto_id do catálogo) [server-only]
    cronograma.functions.ts     # getMeuCronograma (lê análise + schedule p/ o app)
    foto-store.ts               # Foto em MEMÓRIA (set/get/limpar) + processarImagem (compressão)
    config.server.ts, error-*.ts, lovable-error-reporting.ts, utils.ts
  integrations/supabase/
    client.ts            # Cliente browser (anon key, sessão em localStorage)
    client.server.ts     # Cliente admin (service role) — só server (.server)
    auth-middleware.ts   # requireSupabaseAuth (valida Bearer token no serverFn)
    auth-attacher.ts     # Middleware client: anexa o access_token às chamadas de serverFn
    types.ts             # Tipos gerados do schema (Database)
  components/
    MobileShell.tsx      # Layout do app logado + gate de sessão (PWA)
    cronograma-data.tsx  # useMeuCronograma + estados (loading/erro/vazio)
    ui/                  # shadcn/Radix
supabase/
  setup_completo.sql     # Schema consolidado (rodar no SQL Editor)
  migrations/            # Histórico de migrações
public/                  # manifest.webmanifest, sw.js, icon.svg (PWA)
docs/                    # Esta documentação
```

## Arquitetura geral
```mermaid
flowchart TD
  Browser["Navegador / PWA (React 19)"]
  subgraph Vercel["Vercel (TanStack Start / Nitro - __server.func, maxDuration 60)"]
    SSR["SSR + Server Functions"]
    WH["/api/public/mercadopago (webhook)"]
  end
  Supa[("Supabase\nPostgres + Auth + RLS")]
  MP["Mercado Pago\nCheckout Pro"]
  Claude["Anthropic Claude\n/v1/messages"]

  Browser -->|"serverFn (RPC) + Bearer token"| SSR
  Browser -->|"auth (login/OTP) direto"| Supa
  SSR -->|"service role / RLS"| Supa
  SSR -->|"criarPagamento"| MP
  Browser -->|"redirect checkout"| MP
  MP -->|"webhook (pagamento)"| WH
  WH -->|"marca pago=true"| Supa
  SSR -->|"analisarCabelo (pós-quiz)"| Claude
```

## Frontend
- React 19 + TanStack Router. Páginas usam **Server Functions** (`useServerFn`) para o backend.
- React Query gerencia cache (`["minha-analise"]`, `["meu-cronograma"]`).
- **PWA**: `manifest.webmanifest` (`start_url: /app`, standalone), service worker `public/sw.js`
  (network-first), registrado em `__root.tsx`.
- Estética: a landing (`index.tsx`) tem CSS próprio embutido; o app usa tokens Tailwind/shadcn.

## Backend
- **Server Functions** (`createServerFn`) rodam no servidor; as autenticadas usam o middleware
  `requireSupabaseAuth` (exige `Authorization: Bearer <access_token>`, anexado no client por
  `auth-attacher`). Usam o cliente **user-scoped** (RLS) por padrão; operações privilegiadas
  importam dinamicamente `client.server` (service role) **dentro do handler** (nunca no topo,
  pra não vazar no bundle).
- **Webhook** (`api/public/mercadopago.ts`): rota de API pública. Nunca confia no payload —
  consulta a API do MP com `MP_ACCESS_TOKEN`, casa pelo `external_reference` (= `payments.id`)
  e marca `analyses.pago = true`. Só confirma o pagamento (não roda IA).

## Banco de dados
Supabase Postgres. 4 tabelas por-usuário (`profiles`, `analyses`, `payments`, `schedules`) com RLS
por usuário + trigger de criação de perfil no signup; e 2 tabelas de **catálogo global**
(`produtos`, `regras_produto`, *Fase 2B*) somente-leitura para `authenticated` — a lista permitida
de produtos que a IA usa. Detalhes em **DB_SCHEMA.md**.

## Autenticação
- **Supabase Auth**. Dois caminhos de login:
  1. **Senha temporária** (novo cliente): `iniciarJornada` cria/acha o usuário (admin), gera
     senha aleatória e o client faz `signInWithPassword`.
  2. **Código OTP por e-mail** (retorno): `/entrar` usa `signInWithOtp` + `verifyOtp`
     (`type: "email"`). Requer o template de e-mail do Supabase com `{{ .Token }}`.
- **Sessão**: `persistSession` em `localStorage` (client). ServerFns recebem o Bearer token.
- **Gate do PWA**: `MobileShell` checa `getSession`; sem sessão → `/entrar`.

## APIs externas
- **Mercado Pago** — `POST /checkout/preferences` (cria checkout, retorna `init_point`);
  `GET /v1/payments/{id}` (webhook valida). `notification_url` e `back_urls` montados a partir de
  `APP_URL`. Token: `MP_ACCESS_TOKEN` (produção `APP_USR-...`).
- **Anthropic** — `POST /v1/messages`, modelo `claude-opus-4-8`, `max_tokens: 128000` (teto do modelo), system
  prompt + imagem (base64) + respostas do quiz + **catálogo de produtos permitidos** (`produtos`
  ativos + `regras_produto`, injetados na mensagem). A IA referencia produtos por `id`; o servidor
  valida cada id contra o catálogo e descarta inventados. Token: `ANTHROPIC_API_KEY`. Sem
  `output_config` (foi removido — causava 400 sem header beta); resposta parseada como JSON.

## Integrações
- Supabase (DB/Auth), Mercado Pago (pagamento), Anthropic (IA), Vercel (deploy), WhatsApp
  (link de contato no perfil — `wa.me`).

## Fluxo de dados (pós-pagamento → IA)
```mermaid
sequenceDiagram
  participant U as Usuário
  participant App as App (React)
  participant SF as Server Fn
  participant DB as Supabase
  participant AI as Claude

  U->>App: responde quiz
  App->>SF: salvarRespostasQuiz(analysisId, respostas)
  SF->>DB: update analyses.respostas_quiz, status=quiz_concluido
  U->>App: envia 1 foto (fica em memória)
  App->>App: setFoto({analysisId, topo})
  U->>App: /processamento
  App->>SF: analisarCabelo(analysisId, fotoTopo)
  SF->>DB: valida pago + respostas_quiz (RLS)
  SF->>AI: POST /v1/messages (system+foto+quiz)
  AI-->>SF: JSON do cronograma (ou erro após esgotar o orçamento)
  SF->>DB: insert schedules.conteudo; update analyses.status=pronto
  SF-->>App: ok
  App->>U: /app/cronograma
```

## Serviços críticos
- **Webhook do MP**: se não chega, `pago` nunca vira true → cliente preso. (Mitigado pelo poll
  do `?pagamento=sucesso` no quiz, que espera o webhook.)
- **Chamada à IA** (`gerarConteudoIA`): tenta a IA repetidamente dentro de um orçamento de
  ~55s (cada tentativa usa o tempo restante) até obter um JSON válido. **Não há mais fallback
  estático**: se esgotar o orçamento, lança erro e a tela mostra "tentar novamente". Ponto
  sensível — a latência do Opus precisa caber no `maxDuration: 60` da função.
- **Variáveis de ambiente** (ver abaixo): faltando qualquer uma, quebra pagamento/IA/auth.

## Dependências importantes
- `@tanstack/react-start`, `@tanstack/react-router`, `@tanstack/react-query`
- `@supabase/supabase-js`
- `zod`, `tailwindcss`, `lucide-react`, Radix UI
- `@lovable.dev/vite-tanstack-config` (build/Nitro/Vercel preset)

### Variáveis de ambiente
| Var | Uso | Lado |
|---|---|---|
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` | cliente Supabase no browser | client |
| `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` | SSR/middleware | server |
| `SUPABASE_SERVICE_ROLE_KEY` | cliente admin (`client.server`) | server (secreto) |
| `ANTHROPIC_API_KEY` | chamada à IA | server (secreto) |
| `MP_ACCESS_TOKEN` | Mercado Pago (criar preferência + validar webhook) | server (secreto, `APP_USR-`) |
| `APP_URL` | base p/ back_urls + notification_url | server (ex.: `https://maneapp.app`) |

## Decisões arquiteturais identificadas
1. **Foto efêmera (memória), nunca em storage** — privacidade + simplicidade. Custou um ciclo
   de fluxo invertido (bucket temporário), depois revertido.
2. **Pagamento antes do conteúdo** (fluxo original) — escolhido após o invertido trazer
   complexidade (IA no webhook). IA roda no fluxo natural pós-quiz, client-triggered.
3. **Webhook só confirma pagamento**; IA disparada pelo app — reduz acoplamento com o tempo de
   resposta da IA e o timeout do webhook do MP.
4. **`maxDuration: 60`** na função do Vercel — a geração da IA precisa de tempo.
5. **Sem fallback estático** — em vez de entregar um protocolo genérico quando a IA falha, a
   geração tenta repetidamente dentro do orçamento da função e, se falhar, erra (o cliente
   pode tentar de novo). Escolha do dono: priorizar cronograma personalizado real, não genérico.
6. **`UNIQUE(analysis_id)` em schedules** — idempotência (1 cronograma por análise).
7. **Login OTP por código (não magic link)** — funciona dentro do PWA (iOS), sem sair pro browser.

## Áreas que precisam de validação manual
- `cronograma.tsx` (rota raiz) — confirmar se é legado/usado. **[HIPÓTESE: legado]**
- `config.server.ts`, `error-capture.ts`, `lovable-error-reporting.ts` — utilitários do preset
  Lovable; confirmar relevância.
- Confirmar quais env vars estão setadas no Vercel (especialmente `APP_URL`).
