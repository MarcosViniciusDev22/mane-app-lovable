import { createServerFn } from "@tanstack/react-start";
import { getRequestHost, getRequestHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Valor fixo do cronograma. Definido no servidor para impedir manipulação pelo cliente.
const VALOR_CRONOGRAMA = 19.9;

function getBaseUrl() {
  // URL pública do app, definida em UMA variável (APP_URL) — assim trocar de
  // domínio é mudar só esse env, em vez de espalhar pelo código.
  // Ex.: APP_URL=https://maneapp.app
  // Fallback: o host da requisição (cobre dev local e deploys de preview).
  const fromEnv = process.env.APP_URL?.trim().replace(/\/+$/, "");
  if (fromEnv) return fromEnv;
  const host = getRequestHost();
  const proto = getRequestHeader("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

/**
 * Cria a preferência de pagamento no Mercado Pago (tela de desbloqueio).
 *
 * No fluxo invertido, o usuário JÁ está logado e já respondeu o quiz e enviou
 * a foto. Aqui apenas geramos o checkout para a análise atual dele. Quem vira
 * pago=true e dispara a IA é o webhook.
 */
export const criarPagamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    const accessToken = process.env.MP_ACCESS_TOKEN;
    if (!accessToken) {
      console.error("[criar-pagamento] MP_ACCESS_TOKEN não configurado");
      throw new Error(
        "Pagamento indisponível no momento. Tente novamente em instantes.",
      );
    }

    // 1) Acha a análise atual do usuário (mais recente em aberto).
    //    O pagamento é o 1º passo: não exige quiz/foto ainda.
    const { data: analise, error: errAnalise } = await supabase
      .from("analyses")
      .select("id, pago")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (errAnalise) throw errAnalise;
    if (!analise) throw new Error("Crie sua conta antes de pagar.");
    if (analise.pago) throw new Error("Esta análise já está paga.");

    // 2) Dados do pagador (do perfil criado no início da jornada).
    const { data: perfil } = await supabase
      .from("profiles")
      .select("nome, email")
      .eq("id", userId)
      .maybeSingle();

    // 3) Cria payment "pendente".
    const { data: payment, error: paymentErr } = await supabase
      .from("payments")
      .insert({
        user_id: userId,
        analysis_id: analise.id,
        valor: VALOR_CRONOGRAMA,
        status: "pendente",
        metodo: "mercadopago_checkout_pro",
      })
      .select("id")
      .single();
    if (paymentErr || !payment) {
      console.error("[criar-pagamento] erro ao criar payment", paymentErr);
      throw new Error("Não foi possível iniciar o pagamento.");
    }

    // 4) Cria preferência no Mercado Pago.
    const baseUrl = getBaseUrl();
    const preferenceBody = {
      items: [
        {
          id: "cronograma-capilar",
          title: "Cronograma Capilar Personalizado",
          description:
            "Diagnóstico e cronograma capilar masculino personalizado",
          quantity: 1,
          currency_id: "BRL",
          unit_price: VALOR_CRONOGRAMA,
        },
      ],
      payer: {
        name: perfil?.nome ?? undefined,
        email: perfil?.email ?? undefined,
      },
      payment_methods: {
        // Habilita PIX e cartão; bloqueia boleto por sobrar.
        excluded_payment_types: [{ id: "ticket" }, { id: "atm" }],
        installments: 12,
      },
      back_urls: {
        // Após pagar, volta para o quiz (que espera o webhook confirmar pago).
        success: `${baseUrl}/quiz?pagamento=sucesso&payment_id=${payment.id}`,
        pending: `${baseUrl}/quiz?pagamento=pendente&payment_id=${payment.id}`,
        failure: `${baseUrl}/pagamento?status=falha&payment_id=${payment.id}`,
      },
      // Webhook amarrado ao mesmo domínio (APP_URL). Garante que a notificação
      // de pagamento chegue ao endpoint certo, independente do painel do MP.
      notification_url: `${baseUrl}/api/public/mercadopago`,
      auto_return: "approved",
      external_reference: payment.id,
      statement_descriptor: "MANEAPP",
      metadata: {
        payment_id: payment.id,
        analysis_id: analise.id,
        user_id: userId,
      },
    };

    const mpRes = await fetch(
      "https://api.mercadopago.com/checkout/preferences",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(preferenceBody),
      },
    );

    if (!mpRes.ok) {
      const errText = await mpRes.text();
      console.error(
        "[criar-pagamento] Mercado Pago erro",
        mpRes.status,
        errText,
      );
      await supabase
        .from("payments")
        .update({ status: "recusado" })
        .eq("id", payment.id);
      throw new Error(
        "Não foi possível gerar o link de pagamento. Tente novamente.",
      );
    }

    const mpData = (await mpRes.json()) as {
      id: string;
      init_point: string;
      sandbox_init_point?: string;
    };

    // Salva o ID da preferência para conciliação posterior pelo webhook.
    await supabase
      .from("payments")
      .update({ mp_payment_id: mpData.id })
      .eq("id", payment.id);

    // Produção: sempre o init_point (não o sandbox_init_point).
    return {
      payment_id: payment.id,
      preference_id: mpData.id,
      init_point: mpData.init_point,
    };
  });

/**
 * SOMENTE DEV: libera o pagamento da análise atual sem passar pelo Mercado
 * Pago. Bloqueado em produção (NODE_ENV === "production"). Existe porque o
 * webhook do MP não alcança o localhost — então marcamos pago=true à mão para
 * testar o fluxo quiz → foto → cronograma localmente.
 */
export const liberarPagamentoDev = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Indisponível.");
    }
    const { supabase, userId } = context;

    const { data: analise, error } = await supabase
      .from("analyses")
      .select("id, pago")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!analise) throw new Error("Crie sua conta antes de liberar.");

    if (!analise.pago) {
      const { error: upErr } = await supabase
        .from("analyses")
        .update({ pago: true, status: "aguardando_questionario" })
        .eq("id", analise.id);
      if (upErr) throw upErr;
    }

    return { ok: true };
  });
