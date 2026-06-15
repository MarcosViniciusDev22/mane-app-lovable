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
- **Mantenha o fallback** (`PROTOCOLO_PADRAO`): o cliente nunca pode ficar sem entrega.
- **Model ID e formato da API**: confirme na referência oficial. Histórico de bugs:
  - `output_config.format` (saída estruturada) é **válido na Anthropic**, mas exige header
    `anthropic-beta: structured-outputs-2025-11-13`. Sem o header → **400** → fallback.
    Hoje **não** usamos `output_config` (parse de JSON simples). Não readicione sem o header.
  - `max_tokens` baixo trunca o JSON → inválido → fallback. Mantenha folga (atual: 8000).
- Diagnóstico rápido de "veio fallback": olhe `analyses.perfil_capilar` = "Protocolo padrão seguro"
  e os logs `[analise]` no Vercel (latência, erro da API).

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
