import { createServerFn } from "@tanstack/react-start";
import { getRequestHost, getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";

// Valor fixo do cronograma. Definido no servidor para impedir manipulação pelo cliente.
const VALOR_CRONOGRAMA = 19.9;

const inputSchema = z.object({
  nome: z.string().trim().min(2, "Nome muito curto").max(120),
  email: z.string().trim().email("Email inválido").max(255).toLowerCase(),
  whatsapp: z
    .string()
    .trim()
    .min(8, "WhatsApp inválido")
    .max(20)
    .regex(/^[0-9+\-\s()]+$/, "WhatsApp contém caracteres inválidos"),
});

function getBaseUrl() {
  // Monta a URL pública para os back_urls do Mercado Pago.
  const host = getRequestHost();
  const proto = getRequestHeader("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

async function findOrCreateUser(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabaseAdmin: any,
  data: { nome: string; email: string; whatsapp: string },
) {
  // Tenta achar usuário existente pelo email.
  const { data: existing, error: listErr } = await supabaseAdmin.auth.admin.listUsers();
  if (listErr) throw listErr;
  const found = existing.users.find(
    (u: { email?: string | null }) => u.email?.toLowerCase() === data.email,
  );
  if (found) return found.id as string;

  // Cria conta automaticamente (sem senha — usuário fará login por magic link depois).
  const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
    email: data.email,
    email_confirm: true,
    user_metadata: { nome: data.nome, whatsapp: data.whatsapp },
  });
  if (createErr) throw createErr;
  if (!created.user) throw new Error("Falha ao criar usuário");
  return created.user.id as string;
}

export const criarPagamento = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const result = inputSchema.safeParse(input);
    if (!result.success) {
      const msg = result.error.issues.map((i) => i.message).join(" • ");
      throw new Error(msg || "Dados inválidos");
    }
    return result.data;
  })
  .handler(async ({ data }) => {
    const accessToken = process.env.MP_ACCESS_TOKEN;
    if (!accessToken) {
      console.error("[criar-pagamento] MP_ACCESS_TOKEN não configurado");
      throw new Error("Pagamento indisponível no momento. Tente novamente em instantes.");
    }
    // DEBUG: log temporário para verificar qual token está sendo usado
    const tokenPrefix = accessToken.substring(0, 20);
    console.log(`[criar-pagamento] Token sendo usado: ${tokenPrefix}...`);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1) Garante o usuário (signup automático se necessário).
    const userId = await findOrCreateUser(supabaseAdmin, data);

    // Garante perfil (caso o trigger não tenha rodado por algum motivo).
    await supabaseAdmin
      .from("profiles")
      .upsert(
        { id: userId, nome: data.nome, email: data.email, whatsapp: data.whatsapp },
        { onConflict: "id" },
      );

    // 2) Cria analysis vazia em "aguardando_pagamento".
    const { data: analysis, error: analysisErr } = await supabaseAdmin
      .from("analyses")
      .insert({
        user_id: userId,
        status: "aguardando_pagamento",
        pago: false,
      })
      .select("id")
      .single();
    if (analysisErr || !analysis) {
      console.error("[criar-pagamento] erro ao criar analysis", analysisErr);
      throw new Error("Não foi possível iniciar o pagamento.");
    }

    // 3) Cria payment "pendente".
    const { data: payment, error: paymentErr } = await supabaseAdmin
      .from("payments")
      .insert({
        user_id: userId,
        analysis_id: analysis.id,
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
          description: "Diagnóstico e cronograma capilar masculino personalizado",
          quantity: 1,
          currency_id: "BRL",
          unit_price: VALOR_CRONOGRAMA,
        },
      ],
      payer: {
        name: data.nome,
        email: data.email,
      },
      payment_methods: {
        // Habilita PIX e cartão; bloqueia boleto e parcelamento por sobrar.
        excluded_payment_types: [{ id: "ticket" }, { id: "atm" }],
        installments: 12,
      },
      back_urls: {
        success: `${baseUrl}/app?pagamento=sucesso&payment_id=${payment.id}`,
        pending: `${baseUrl}/app?pagamento=pendente&payment_id=${payment.id}`,
        failure: `${baseUrl}/pagamento?status=falha&payment_id=${payment.id}`,
      },
      auto_return: "approved",
      external_reference: payment.id,
      statement_descriptor: "MANEAPP",
      metadata: {
        payment_id: payment.id,
        analysis_id: analysis.id,
        user_id: userId,
      },
    };

    const mpRes = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(preferenceBody),
    });

    if (!mpRes.ok) {
      const errText = await mpRes.text();
      console.error("[criar-pagamento] Mercado Pago erro", mpRes.status, errText);
      // Marca o pagamento como erro para auditoria.
      await supabaseAdmin
        .from("payments")
        .update({ status: "recusado" })
        .eq("id", payment.id);
      throw new Error("Não foi possível gerar o link de pagamento. Tente novamente.");
    }

    const mpData = (await mpRes.json()) as {
      id: string;
      init_point: string;
      sandbox_init_point?: string;
    };

    // DEBUG: log temporário da resposta da MP
    console.log(
      `[criar-pagamento] Resposta da MP - init_point: ${mpData.init_point?.substring(0, 50)}...`,
    );
    console.log(
      `[criar-pagamento] Resposta da MP - sandbox_init_point: ${mpData.sandbox_init_point?.substring(0, 50) || "undefined"}...`,
    );

    // Salva o ID da preferência para conciliação posterior pelo webhook.
    await supabaseAdmin
      .from("payments")
      .update({ mp_payment_id: mpData.id })
      .eq("id", payment.id);

    const checkoutUrl = mpData.init_point;
    console.log(
      `[criar-pagamento] URL final sendo retornada: ${checkoutUrl.substring(0, 50)}...`,
    );

    return {
      payment_id: payment.id,
      preference_id: mpData.id,
      init_point: checkoutUrl,
    };
  });
