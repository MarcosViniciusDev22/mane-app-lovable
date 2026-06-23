import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { z } from "zod";

// =====================================================================
// Server functions da área administrativa (/admin).
//
// SEGURANÇA — em camadas, todas no servidor:
//   1. requireSupabaseAuth: valida o Bearer token e dá o userId real.
//   2. assertAdmin: lê profiles.role DESTE usuário (via client com RLS, que
//      só enxerga o próprio perfil) e barra quem não for 'admin'.
//   3. supabaseAdmin (service_role): usado SÓ depois do passo 2 para as
//      leituras/escritas que cruzam dados de todos os usuários.
//
// O guard nunca depende do React no cliente: mesmo que alguém renderize a
// página /admin na marra, nenhuma destas funções devolve dado sem ser admin.
// =====================================================================

/**
 * Confere que o usuário logado é admin. Lê o próprio perfil com o client
 * autenticado (a policy "Users view own profile" garante que ele só vê a
 * própria linha — inclusive a coluna role). Lança se não for admin.
 */
async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase
    .from("profiles")
    .select("role")
    .eq("id", context.userId)
    .maybeSingle();
  if (error) throw error;
  if (!data || data.role !== "admin") {
    throw new Error("Acesso negado.");
  }
}

/**
 * Usado pelo guard da rota e pelo roteamento pós-login. Devolve só um booleano
 * — nunca vaza dado. Seguro chamar com qualquer usuário autenticado.
 */
export const verificarAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("profiles")
      .select("role")
      .eq("id", context.userId)
      .maybeSingle();
    return { isAdmin: data?.role === "admin" };
  });

/**
 * Métricas do topo do painel: total de usuários e ativos nas últimas 24h
 * (contados por profiles.last_seen_at, carimbado quando o cliente abre o app).
 */
export const getMetricas = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );

    const desde24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const [totalRes, ativosRes] = await Promise.all([
      supabaseAdmin
        .from("profiles")
        .select("id", { count: "exact", head: true }),
      supabaseAdmin
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .gte("last_seen_at", desde24h),
    ]);

    return {
      totalUsuarios: totalRes.count ?? 0,
      ativos24h: ativosRes.count ?? 0,
    };
  });

const STATUS_VALIDOS = [
  "aguardando_pagamento",
  "aguardando_questionario",
  "quiz_concluido",
  "processando",
  "pronto",
  "erro",
] as const;

const listarSchema = z.object({
  status: z.enum(STATUS_VALIDOS).optional(),
});

export type AdminAnaliseRow = {
  id: string;
  status: string;
  pago: boolean;
  nome: string | null;
  email: string | null;
  dataPedido: string; // ISO — created_at do pagamento, ou da análise se não houver
};

/**
 * Lista uma linha por análise (com nome/e-mail do cliente e data do pedido).
 * Não há FK direta analyses→profiles, então buscamos em consultas separadas e
 * costuramos em memória — evita depender de embedding do PostgREST.
 */
export const listarAnalises = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => listarSchema.parse(input ?? {}))
  .handler(async ({ data, context }): Promise<AdminAnaliseRow[]> => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );

    let q = supabaseAdmin
      .from("analyses")
      .select("id, user_id, status, pago, created_at")
      .order("created_at", { ascending: false });
    if (data.status) q = q.eq("status", data.status);

    const { data: analises, error } = await q;
    if (error) throw error;
    if (!analises || analises.length === 0) return [];

    const userIds = [...new Set(analises.map((a) => a.user_id))];
    const analysisIds = analises.map((a) => a.id);

    const [{ data: perfis }, { data: pagamentos }] = await Promise.all([
      supabaseAdmin.from("profiles").select("id, nome, email").in("id", userIds),
      supabaseAdmin
        .from("payments")
        .select("analysis_id, created_at")
        .in("analysis_id", analysisIds)
        .order("created_at", { ascending: false }),
    ]);

    const perfilPorId = new Map((perfis ?? []).map((p) => [p.id, p]));
    // O primeiro de cada analysis_id é o mais recente (ordenado desc acima).
    const pagamentoMaisRecente = new Map<string, string>();
    for (const p of pagamentos ?? []) {
      if (!pagamentoMaisRecente.has(p.analysis_id)) {
        pagamentoMaisRecente.set(p.analysis_id, p.created_at);
      }
    }

    return analises.map((a) => {
      const perfil = perfilPorId.get(a.user_id);
      return {
        id: a.id,
        status: a.status,
        pago: a.pago,
        nome: perfil?.nome ?? null,
        email: perfil?.email ?? null,
        dataPedido: pagamentoMaisRecente.get(a.id) ?? a.created_at,
      };
    });
  });

const detalheSchema = z.object({ analysisId: z.string().uuid() });

/** Detalhe completo de uma análise para o painel lateral. */
export const getDetalheAnalise = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => detalheSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );

    const { data: analise, error } = await supabaseAdmin
      .from("analyses")
      .select(
        "id, user_id, respostas_quiz, perfil_capilar, diagnostico, status, pago, created_at",
      )
      .eq("id", data.analysisId)
      .maybeSingle();
    if (error) throw error;
    if (!analise) throw new Error("Análise não encontrada.");

    const [{ data: perfil }, { data: pagamentos }, { data: cronograma }] =
      await Promise.all([
        supabaseAdmin
          .from("profiles")
          .select("nome, email, whatsapp")
          .eq("id", analise.user_id)
          .maybeSingle(),
        supabaseAdmin
          .from("payments")
          .select("id, valor, metodo, status, mp_payment_id, created_at")
          .eq("analysis_id", data.analysisId)
          .order("created_at", { ascending: false }),
        supabaseAdmin
          .from("schedules")
          .select("conteudo, created_at")
          .eq("analysis_id", data.analysisId)
          .maybeSingle(),
      ]);

    return {
      analise,
      perfil: perfil ?? null,
      pagamentos: pagamentos ?? [],
      cronograma: (cronograma?.conteudo as Json | undefined) ?? null,
    };
  });

const acaoSchema = z.object({ analysisId: z.string().uuid() });

/**
 * LIBERAR ACESSO MANUAL — espelha o que o webhook do Mercado Pago faz numa
 * aprovação: marca o pagamento como aprovado, a análise como paga e move o
 * status para aguardando_questionario (o cliente segue o fluxo normal: quiz →
 * foto → IA, dentro do app). Sem estorno/cobrança — só libera.
 */
export const liberarAcessoManual = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => acaoSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );

    const { data: analise, error } = await supabaseAdmin
      .from("analyses")
      .select("id, user_id, pago, status")
      .eq("id", data.analysisId)
      .maybeSingle();
    if (error) throw error;
    if (!analise) throw new Error("Análise não encontrada.");
    if (analise.pago) throw new Error("Esta análise já está paga.");

    // Reaproveita o pagamento pendente mais recente; se não houver, cria um
    // registro de liberação manual para manter o histórico consistente.
    const { data: pagamento } = await supabaseAdmin
      .from("payments")
      .select("id")
      .eq("analysis_id", data.analysisId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (pagamento) {
      const { error: upPay } = await supabaseAdmin
        .from("payments")
        .update({ status: "aprovado" })
        .eq("id", pagamento.id);
      if (upPay) throw upPay;
    } else {
      const { error: insPay } = await supabaseAdmin.from("payments").insert({
        user_id: analise.user_id,
        analysis_id: analise.id,
        valor: 29.9,
        metodo: "liberacao_manual",
        status: "aprovado",
      });
      if (insPay) throw insPay;
    }

    const { error: upAnalise } = await supabaseAdmin
      .from("analyses")
      .update({ pago: true, status: "aguardando_questionario" })
      .eq("id", data.analysisId);
    if (upAnalise) throw upAnalise;

    return { ok: true };
  });

/**
 * CANCELAR PEDIDO — marca os pagamentos da análise como recusados e remove o
 * acesso (pago=false). NÃO faz estorno: o reembolso, se houver, é feito à mão
 * no painel do Mercado Pago. (O enum de analyses não tem 'cancelado'; o estado
 * cancelado é representado pelos pagamentos recusados + pago=false.)
 */
export const cancelarPedido = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => acaoSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );

    const { data: analise, error } = await supabaseAdmin
      .from("analyses")
      .select("id, status")
      .eq("id", data.analysisId)
      .maybeSingle();
    if (error) throw error;
    if (!analise) throw new Error("Análise não encontrada.");
    if (analise.status === "pronto") {
      throw new Error("Não é possível cancelar um pedido já concluído.");
    }

    const { error: upPay } = await supabaseAdmin
      .from("payments")
      .update({ status: "recusado" })
      .eq("analysis_id", data.analysisId)
      .neq("status", "recusado");
    if (upPay) throw upPay;

    const { error: upAnalise } = await supabaseAdmin
      .from("analyses")
      .update({ pago: false })
      .eq("id", data.analysisId);
    if (upAnalise) throw upAnalise;

    return { ok: true };
  });

const apagarSchema = z.object({ userId: z.string().uuid() });

/**
 * APAGAR USUÁRIO — remove a conta em auth.users via Admin API (service_role).
 * Os FKs ON DELETE CASCADE do schema apagam em cascata tudo do usuário:
 * profiles, analyses, payments e schedules. Irreversível e sem estorno.
 *
 * Trava: um admin não pode apagar a própria conta (evita se trancar pra fora).
 */
export const apagarUsuario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => apagarSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.userId === context.userId) {
      throw new Error("Você não pode apagar a própria conta de admin.");
    }

    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );

    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw error;

    return { ok: true };
  });
