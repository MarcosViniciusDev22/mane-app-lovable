# PRD — Maneapp (Cronograma Capilar Masculino)

> Fonte de contexto permanente. O que vem do código/landing está afirmado; o que é
> inferência de negócio está marcado como **[HIPÓTESE]** e precisa de validação do dono.

## Objetivo principal
Entregar, de forma automatizada e barata, um **cronograma capilar personalizado para homens**:
o usuário responde um questionário, envia 1 foto do topo da cabeça, e recebe um plano semanal
(diagnóstico + rotina dia a dia + produtos recomendados) gerado por IA, acessível como um
app (PWA).

## Problema que resolve
Cuidado capilar masculino é mal explicado: sobra dica genérica/feminina e falta orientação
direta para homens. O cliente erra produto e rotina "no chute". O Maneapp transforma isso em
um **método personalizado e objetivo**, por um preço baixo (R$ 19,90, pagamento único).

## Público-alvo
Homens (≈18–55+) que querem cuidar do cabelo sem virar especialistas — preocupados com
oleosidade, queda, ressecamento, frizz ou saúde geral do cabelo. Mercado **Brasil** (conteúdo
em PT-BR, pagamento via Mercado Pago, Pix/cartão).

## ICP (Perfil de Cliente Ideal) — **[HIPÓTESE]**
- Homem 25–40 anos, urbano, usa smartphone, compra digital por impulso de baixo ticket.
- Já notou um problema concreto (oleosidade/queda) e quer solução prática "pronta na hora".
- Disposto a seguir uma rotina simples; não busca milagre nem acompanhamento médico.
- *Validar com dados reais de quem compra.*

## Casos de uso
1. **Novo cliente**: landing → cria conta → paga → responde quiz → manda foto → recebe cronograma.
2. **Cliente recorrente**: volta no app instalado (PWA), faz login por código (OTP) e acessa o
   cronograma salvo.
3. **Acompanhamento diário**: na aba "Hoje", marca as tarefas do dia do cronograma.
4. **Consulta de produtos**: vê os produtos recomendados (premium e intermediário).

## Funcionalidades atuais (no código)
- Landing page de vendas (`/`) com CTAs.
- Criação de conta + login automático por senha temporária (`/comecar` → `iniciarJornada`).
- Login de retorno por **código OTP de e-mail** (`/entrar`).
- Pagamento único via **Mercado Pago Checkout Pro** (Pix/cartão), confirmado por **webhook**.
- Trava de acesso: quiz/foto só após `pago = true`.
- Questionário (~16 perguntas) salvo em `analyses.respostas_quiz`.
- Upload de **1 foto** (topo da cabeça), mantida **só na memória do navegador**.
- Geração do cronograma por **IA (Claude/Anthropic)** com **retry dentro do orçamento da função**
  (sem fallback estático — se a IA falhar, o cliente vê erro e pode tentar de novo).
- **Recomendação de produtos por catálogo curado** (*Fase 2B*): a IA só recomenda produtos de uma
  **lista permitida** (tabela `produtos`, editada pelo dono no Supabase), referenciando por `id`;
  o servidor valida os ids. A aba Produtos mostra nome/descrição/faixa de preço (sem link de compra ainda).
- App PWA instalável: abas **Hoje**, **Cronograma**, **Produtos**, **Perfil**.
- Tema claro/escuro; perfil com avatar local, edição de nome e logout.

## Funcionalidades futuras — **[HIPÓTESE]**
- Reprocessar/atualizar cronograma ao longo do tempo (evolução).
- Notificações/lembretes (push) das tarefas do dia.
- Links de afiliado reais nos produtos (campo `link_afiliado` existe, hoje vazio).
- E-mail transacional (recibo, "seu cronograma está pronto").
- Histórico de múltiplas análises por usuário.
- Garantia de 7 dias operacionalizada (prometida na landing — sem fluxo de reembolso no código).

## Fluxo principal do usuário (atual — pós-reversão)
```
Landing (/) → /comecar (conta + login) → /pagamento → [Mercado Pago] →
volta em /quiz?pagamento=sucesso (espera webhook confirmar pago) →
quiz → /upload-fotos (1 foto, memória) → /processamento (IA) → /app/cronograma
```

## Regras de negócio
- **Pagamento antes do conteúdo**: quiz e foto só liberam com `pago = true`.
- **Preço fixo no servidor**: R$ 19,90 definido em `pagamentos.functions.ts` (não confiável do cliente).
- **IA só roda pago**: `analisarCabelo` valida `pago` + `respostas_quiz` antes de chamar a IA.
- **Sem fallback genérico**: a IA é tentada repetidamente dentro do orçamento (~55s); se falhar,
  o cliente vê erro e pode tentar de novo (decisão do dono: só entregar cronograma real).
- **1 cronograma por análise**: `UNIQUE(analysis_id)` em `schedules`.
- **Foto efêmera**: nunca persistida (sem storage/tabela) — só trafega até a IA.
- **Nunca prometer reverter calvície**: regra explícita no prompt do sistema da IA.

## Métricas de sucesso — **[HIPÓTESE]**
- Conversão landing → pagamento.
- Conclusão pós-pagamento (pagou → recebeu cronograma).
- % de cronogramas gerados pela IA vs. fallback (qualidade da IA).
- Recompra/retorno (logins via OTP).
- *Não há instrumentação de analytics no código hoje — precisa ser adicionada.*

## Roadmap resumido — **[HIPÓTESE]**
1. **Estabilizar a geração da IA** (garantir cronograma personalizado, não fallback). *(em foco)*
2. Instrumentar métricas/analytics de funil.
3. E-mail transacional + lembretes.
4. Monetização de produtos (afiliados) e evolução do cronograma ao longo do tempo.

## Áreas que precisam de validação manual
- Toda a seção de **negócio** (ICP, métricas, roadmap, funcionalidades futuras) é inferida —
  confirmar com o dono.
- Política de **garantia de 7 dias** (prometida na landing, sem implementação).
- Preço e posicionamento.
