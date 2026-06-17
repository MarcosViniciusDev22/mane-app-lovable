# AI_RULES — Regras permanentes para IA no Maneapp

> Regras de trabalho para qualquer IA (Claude Code etc.) atuando neste repositório.
> Lê **PRD.md**, **ARCHITECTURE.md** e **DB_SCHEMA.md** antes de mudanças não triviais.

## Princípios gerais
1. **Escopo limitado.** Faça só o que foi pedido. Não amplie o escopo por conta própria.
2. **Analise apenas o que é relevante** ao pedido — mas leia o suficiente para não quebrar nada
   relacionado (gates, RLS, fluxo de pagamento).
3. **Não refatore partes não relacionadas.** Nada de "limpezas" oportunistas fora do escopo.
4. **Não mude a arquitetura sem justificativa** explícita e aprovada (ver "Decisões" no ARCHITECTURE).
5. **Priorize simplicidade e manutenção.** A complexidade já custou caro aqui (fluxo invertido).
   Quando houver dúvida, escolha a solução mais simples que funciona.
6. **Peça contexto quando faltar.** Se a intenção/ambiente não estiver claro, pergunte antes de assumir.
7. **Evite mudanças desnecessárias.** Menos diff = menos risco.
8. **Explique impactos antes de grandes alterações** (banco, pagamento, auth, fluxo do usuário).
9. **Respostas objetivas.** Direto ao ponto; sem enrolação.
10. **Edits cirúrgicos.** Prefira alterações pontuais a reescrever arquivos inteiros.
11. **Não invente fatos.** Se for suposição, marque **[HIPÓTESE]**. Confirme model IDs/APIs na
    referência oficial (skill `claude-api`) em vez de chutar.

## Regras específicas deste projeto

### Pagamento & acesso
- **Nunca** deixe o quiz/foto/IA acessíveis sem `pago = true`. A trava de pagamento é regra de negócio.
- O **preço** (R$ 19,90) é definido no servidor (`pagamentos.functions.ts`). Não confie em valor do cliente.
- O **webhook só confirma o pagamento** (`pago=true`). Não coloque a IA no webhook (foi removido de propósito).
- `external_reference` enviado ao MP é o `payments.id`. Mantenha esse vínculo.
- Mudou domínio? É só a env `APP_URL` — não hardcode URL em lugar nenhum.

### IA (geração do cronograma)
- A IA roda em `analisarCabelo` (serverFn, pós-quiz) chamando `gerarConteudoIA`.
- **Sempre** valide `pago` + `respostas_quiz` antes de chamar a IA (trava de custo).
- **Sem fallback estático** (decisão do dono): `gerarConteudoIA` tenta a IA repetidamente dentro
  de um orçamento de ~55s (cada tentativa usa o tempo restante até o `maxDuration: 60`). Se
  esgotar sem JSON válido, **lança erro** — não reintroduza um `PROTOCOLO_PADRAO`/conteúdo genérico.
- **Model ID e formato da API**: confirme na referência oficial. Histórico de bugs:
  - `output_config.format` (saída estruturada) é **válido na Anthropic**, mas exige header
    `anthropic-beta: structured-outputs-2025-11-13`. Sem o header → **400**. Hoje **não** usamos
    `output_config` (parse de JSON simples). Não readicione sem o header.
  - `max_tokens` baixo trunca o JSON → inválido. Hoje está no teto do modelo (128000) — não reduza.
  - **Latência do Opus x timeout**: a causa histórica de falha foi o timeout por tentativa (25s,
    calibrado p/ Sonnet) ser menor que o tempo do Opus → aborto → falha. Agora cada tentativa usa
    todo o tempo restante do orçamento. Se ainda estourar, ou suba o `maxDuration` (exige plano
    Vercel que permita) ou troque o modelo por um mais rápido (ex.: Sonnet).
- Diagnóstico rápido de falha: veja os logs `[analise]` no Vercel (latência, erro da API, nº de
  tentativas). `analyses.status` fica em `quiz_concluido` quando a geração falha (não vira `pronto`).

### Catálogo de produtos (Fase 2B)
- A IA **só pode recomendar produtos da lista permitida** (tabelas `produtos` + `regras_produto`).
  `analisarCabelo` carrega os `produtos` ativos + regras e passa para `gerarConteudoIA`, que injeta
  no prompt. A IA referencia por `produto_id`; o servidor **valida cada id** contra o catálogo
  enviado (descarta inventados, sem quebrar o cronograma) e **enriquece** com nome/descrição/faixa/preço.
- O catálogo é **global e somente-leitura** (RLS de SELECT p/ `authenticated`). Edição é manual do
  dono no Supabase Table Editor — **não** crie tela de CRUD no app. Sem mapeamento quiz→perfil no
  código: manda-se a lista inteira e a IA escolhe (perfis podem se combinar).
- Não dependa de `link_afiliado` (vazio nesta fase). A aba Produtos mostra nome/descrição/faixa,
  **sem botão de compra**. Logs: `[analise] ... produtos válidos: N, descartados: M`.

### Fotos
- A foto fica **só na memória** (`foto-store.ts`) — **nunca** persista em banco/Storage.
  Não reintroduza bucket/tabela de fotos sem decisão explícita do dono.

### Banco / Supabase
- Toda tabela tem **RLS**; serverFn autenticada usa o cliente user-scoped por padrão. Use
  `client.server` (service role) só quando necessário e **importado dentro do handler**.
- Schema de verdade: `supabase/setup_completo.sql`. Mudou o schema? Crie migração em
  `supabase/migrations/` **e** reflita no `setup_completo.sql` **e** em `src/integrations/supabase/types.ts`.
- O Supabase **bloqueia** DELETE direto em `storage.*` via SQL — bucket se remove pela UI.

### Auth
- Dois caminhos: senha temporária (novo) e **OTP por código** (retorno, `/entrar`). OTP precisa do
  template de e-mail com `{{ .Token }}`. Não troque por magic link (quebra no PWA do iOS).

### Frontend / Rotas
- Rotas são file-based; adicionar rota regenera `routeTree.gen.ts` no build. Use `as never` em
  `navigate` quando o tipo ainda não regenerou (padrão já presente no código).
- Server-only: arquivos `*.server.ts` e imports de `client.server` **nunca** podem ir pro bundle
  do cliente — importe dinamicamente dentro de handlers de serverFn.

## Verificação obrigatória antes de concluir uma mudança de código
1. `npx tsc --noEmit` (0 erros).
2. `npx eslint` nos arquivos tocados (0 erros — rode `--fix` para formatação Prettier).
3. `npm run build` quando mexer em rotas/config/serverFns.
4. Para mudanças observáveis no app, descrever como testar (fluxo Pix, conferir banco/logs).
5. Commit/push **só quando o usuário pedir**; mensagens claras. Migrações de banco são passo
   manual do dono no Supabase — avise.

## Tom e comunicação
- Português (PT-BR), direto, sem floreio.
- Antes de uma mudança grande, explique **o quê / por quê / impacto** e confirme.
- Ao terminar, diga objetivamente o que mudou e o que o dono precisa fazer (env, migração, etc.).
