# DB_SCHEMA — Maneapp (Supabase / Postgres)

> Fonte de verdade: `supabase/setup_completo.sql` + `supabase/migrations/*`. Schema `public`.
> Fotos **não** são armazenadas (sem tabela, sem Storage) — trafegam só na memória do navegador.

## Diagrama ER
```mermaid
erDiagram
  auth_users ||--|| profiles : "id = profiles.id"
  auth_users ||--o{ analyses : "user_id"
  auth_users ||--o{ payments : "user_id"
  auth_users ||--o{ schedules : "user_id"
  analyses ||--o{ payments : "analysis_id"
  analyses ||--|| schedules : "analysis_id (UNIQUE)"

  profiles {
    uuid id PK "= auth.users.id"
    text nome
    text email
    text whatsapp
    timestamptz created_at
  }
  analyses {
    uuid id PK
    uuid user_id FK
    jsonb respostas_quiz
    text perfil_capilar
    text diagnostico
    text status
    boolean pago
    timestamptz created_at
  }
  payments {
    uuid id PK
    uuid user_id FK
    uuid analysis_id FK
    numeric valor
    text metodo
    text status
    text mp_payment_id
    timestamptz created_at
  }
  schedules {
    uuid id PK
    uuid analysis_id FK "UNIQUE"
    uuid user_id FK
    jsonb conteudo
    timestamptz created_at
  }
```

## Tabelas

### `public.profiles` — 1 linha por usuário (id = auth.users.id)
| Coluna | Tipo | Notas |
|---|---|---|
| `id` | uuid | **PK**, FK → `auth.users(id)` ON DELETE CASCADE |
| `nome` | text | |
| `email` | text | |
| `whatsapp` | text | |
| `created_at` | timestamptz | default `now()` |

Criado automaticamente no signup pelo trigger `on_auth_user_created`.

### `public.analyses` — uma "jornada" de análise do usuário
| Coluna | Tipo | Notas |
|---|---|---|
| `id` | uuid | **PK**, default `gen_random_uuid()` |
| `user_id` | uuid | **FK** → `auth.users(id)` CASCADE |
| `respostas_quiz` | jsonb | respostas do questionário |
| `perfil_capilar` | text | resumo gravado pela IA |
| `diagnostico` | text | resumo gravado pela IA |
| `status` | text | CHECK (ver abaixo), default `aguardando_pagamento` |
| `pago` | boolean | default `false` — trava de acesso |
| `created_at` | timestamptz | default `now()` |

**Índice:** `idx_analyses_user (user_id)`.
**CHECK `analyses_status_check`** — `status IN`:
`aguardando_pagamento`, `aguardando_questionario`, `quiz_concluido`, `processando`, `pronto`, `erro`.

> Transições típicas (fluxo atual): `aguardando_pagamento` → (webhook) `aguardando_questionario`
> → (salvar quiz) `quiz_concluido` → (IA salva) `pronto`. `processando`/`erro` são legados do
> fluxo invertido — ainda válidos no CHECK, mas não usados no caminho atual.
>
> **Nota:** a coluna `foto_uploaded_at` (do fluxo invertido) foi **removida** na reversão.

### `public.payments` — tentativas de pagamento (Mercado Pago)
| Coluna | Tipo | Notas |
|---|---|---|
| `id` | uuid | **PK** — é o `external_reference` enviado ao MP |
| `user_id` | uuid | **FK** → `auth.users(id)` CASCADE |
| `analysis_id` | uuid | **FK** → `analyses(id)` CASCADE |
| `valor` | numeric(10,2) | R$ 19,90 |
| `metodo` | text | ex.: `mercadopago_checkout_pro` / método retornado pelo MP |
| `status` | text | CHECK `('pendente','aprovado','recusado')`, default `pendente` |
| `mp_payment_id` | text | id da preferência e, após webhook, do pagamento real |
| `created_at` | timestamptz | default `now()` |

**Índices:** `idx_payments_user (user_id)`, `idx_payments_analysis (analysis_id)`.

### `public.schedules` — o cronograma gerado
| Coluna | Tipo | Notas |
|---|---|---|
| `id` | uuid | **PK** |
| `analysis_id` | uuid | **FK** → `analyses(id)` CASCADE, **UNIQUE** (`schedules_analysis_id_unique`) |
| `user_id` | uuid | **FK** → `auth.users(id)` CASCADE |
| `conteudo` | jsonb | JSON completo do cronograma (estrutura abaixo) |
| `created_at` | timestamptz | default `now()` |

**Índices:** `idx_schedules_user (user_id)`, `idx_schedules_analysis (analysis_id)`.

#### Estrutura do `conteudo` (JSON da IA)
```json
{
  "nome_cliente": "", "perfil_capilar": "", "diagnostico": "", "objetivo_principal": "",
  "cronograma_semanal": [{ "dia": "", "tarefas": [{ "etapa": "", "detalhe": "" }] }],
  "categorias": [{
    "categoria": "", "texto_explicativo": "",
    "produtos_recomendados": [{
      "produto_id": "", "categoria": "", "nome_produto": "",
      "descricao_produto": "", "faixa_preco": "", "preco_referencia": ""
    }]
  }],
  "dicas_extras": [], "aviso_queda": "", "expectativa": ""
}
```
> A IA devolve só `{ produto_id, faixa }` em `produtos_recomendados`; o servidor
> (`gerar-cronograma.server.ts`) **valida cada `produto_id` contra `produtos`** e
> **enriquece** o item com nome/descrição/faixa/preço antes de salvar (resolução por id, nunca por nome).
> **Formato legado** (cronogramas antigos): `produtos_recomendados` no topo, com
> `{ tipo, premium, intermediario, como_usar, link_afiliado }`. A aba Produtos ainda lê esse formato.

### `public.produtos` — catálogo global da IA (lista permitida) — *Fase 2B*
Catálogo **global** (não pertence a um usuário). Editado pelo dono via Supabase Table Editor
(sem CRUD no app). Seed em `migrations/20260617120000_produtos_e_regras.sql` (81 produtos).
| Coluna | Tipo | Notas |
|---|---|---|
| `id` | uuid | **PK**, default `gen_random_uuid()` — a IA referencia por este id |
| `categoria` | text | ex.: `Shampoo`, `Leave-in Leve`, `Máscara de Reconstrução` |
| `criterio_tecnico` | text | critério obrigatório da categoria (repetido por linha) |
| `nome_produto` | text | ex.: `Wella Elements` |
| `descricao_produto` | text | ex.: `Shampoo Renovador` |
| `faixa_preco` | text | CHECK `('custo-beneficio','intermediario','premium')` |
| `preco_referencia` | text | ex.: `R$ 40 – R$ 120` |
| `perfil_aplicavel` | text[] | tags: `fio_fino_ressecado`, `couro_oleoso_anticaida`, `cacheado`, `cabelo_com_quimica` |
| `link_afiliado` | text | reservado p/ uso futuro (vazio hoje) |
| `ativo` | boolean | default `true` — RLS só expõe ativos |
| `created_at` | timestamptz | default `now()` |

**Índices:** `idx_produtos_perfil` (GIN em `perfil_aplicavel`), `idx_produtos_categoria (categoria)`.

### `public.regras_produto` — ingredientes proibidos/valorizados — *Fase 2B*
| Coluna | Tipo | Notas |
|---|---|---|
| `id` | uuid | **PK**, default `gen_random_uuid()` |
| `tipo` | text | CHECK `('proibido','valorizado')` |
| `regra` | text | ex.: `Sulfato (SLS, SLES)` |
| `contexto` | text | onde se aplica; `null` = regra geral |

## Relacionamentos / chaves
- `profiles.id` → `auth.users.id` (1–1).
- `analyses.user_id`, `payments.user_id`, `schedules.user_id` → `auth.users.id` (N–1).
- `payments.analysis_id` → `analyses.id` (N–1).
- `schedules.analysis_id` → `analyses.id` (**1–1**, por causa do UNIQUE).
- Todas as FKs com **ON DELETE CASCADE**.

## RLS (Row Level Security)
Habilitado em **todas** as tabelas. Nas 4 tabelas por-usuário (`profiles`, `analyses`, `payments`,
`schedules`): o usuário só acessa as **próprias** linhas (`auth.uid() = user_id`, e em `profiles`
`auth.uid() = id`), com policies separadas para SELECT/INSERT/UPDATE/DELETE no role `authenticated`.
`service_role` tem `GRANT ALL` (usado pelo servidor via `client.server`, que ignora RLS).

As tabelas de **catálogo** (`produtos`, `regras_produto`) são **globais e somente-leitura** para
`authenticated`: só `GRANT SELECT` + uma policy de SELECT (produtos: `USING (ativo = true)`;
regras: `USING (true)`). Escrita é feita pelo dono no Supabase Dashboard (service_role / Editor).

```sql
-- exemplo (analyses)
CREATE POLICY "Users view own analyses" ON public.analyses
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
-- + INSERT/UPDATE/DELETE análogos com WITH CHECK (auth.uid() = user_id)
```

## Triggers
- **`on_auth_user_created`** (AFTER INSERT em `auth.users`, FOR EACH ROW) → executa
  `public.handle_new_user()`.

## Funções do banco
- **`public.handle_new_user()`** — `SECURITY DEFINER`, `search_path = public`. Insere em
  `profiles` lendo `raw_user_meta_data` (`nome`, `whatsapp`) + `email` do novo usuário.
  `EXECUTE` revogado de PUBLIC/anon/authenticated (só o trigger chama).

## Fluxos importantes de dados
- **Signup** → trigger cria `profiles`.
- **Início (iniciarJornada)** → upsert `profiles`; cria `analyses` (`pago=false`).
- **Pagamento (criarPagamento)** → insere `payments` (`pendente`) com `external_reference = payments.id`.
- **Webhook aprovado** → `payments.status=aprovado`, `analyses.pago=true` + `status=aguardando_questionario`.
- **Quiz** → `analyses.respostas_quiz` + `status=quiz_concluido`.
- **IA (analisarCabelo)** → lê o catálogo (`produtos` ativos + `regras_produto`), passa para a IA;
  insere `schedules.conteudo` (com produtos validados por id); `analyses.perfil_capilar/diagnostico/status=pronto`.
- **App** → `getMeuCronograma` lê `analyses` (mais recente) + `schedules` associado.

## Storage
Nenhum bucket em uso. (O bucket `fotos-temp`, do fluxo invertido, foi removido; remoção do
bucket em si é feita pela UI do Storage — o Supabase bloqueia DELETE em `storage.*` via SQL.)

## Áreas que precisam de validação manual
- Confirmar no Supabase real que a coluna `foto_uploaded_at` foi dropada e o bucket `fotos-temp`
  removido.
- Confirmar que o **template de e-mail** (Auth → Email Templates → Magic Link) tem `{{ .Token }}`
  para o login OTP funcionar.
