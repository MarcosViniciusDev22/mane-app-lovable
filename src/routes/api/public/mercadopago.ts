import { createFileRoute } from "@tanstack/react-router";

/**
 * Webhook do Mercado Pago.
 *
 * MP envia notificações POST (e às vezes GET) com um identificador de recurso.
 * Nunca confiamos no payload — sempre consultamos a API do MP usando o
 * MP_ACCESS_TOKEN do servidor para obter o status real do pagamento e o
 * external_reference (que é o id da linha em public.payments).
 *
 * Sempre respondemos 200 após processar (ou após falha não-recuperável de
 * payload), para evitar tempestade de retries. Falhas transitórias da API
 * do MP devolvem 503 para que o MP tente de novo.
 */

type MpPaymentStatus =
  | "approved"
  | "pending"
  | "in_process"
  | "in_mediation"
  | "rejected"
  | "cancelled"
  | "refunded"
  | "charged_back"
  | "authorized";

interface MpPayment {
  id: number | string;
  status: MpPaymentStatus;
  status_detail?: string;
  external_reference?: string | null;
  payment_method_id?: string | null;
  payment_type_id?: string | null;
  transaction_amount?: number | null;
}

function mapStatus(mpStatus: MpPaymentStatus): {
  internal: "aprovado" | "pendente" | "recusado";
  pago: boolean;
} {
  switch (mpStatus) {
    case "approved":
      return { internal: "aprovado", pago: true };
    case "pending":
    case "in_process":
    case "in_mediation":
    case "authorized":
      return { internal: "pendente", pago: false };
    case "rejected":
    case "cancelled":
    case "refunded":
    case "charged_back":
    default:
      return { internal: "recusado", pago: false };
  }
}

async function extractPaymentId(request: Request): Promise<string | null> {
  // MP pode mandar o id em diferentes lugares dependendo do tipo de notificação.
  const url = new URL(request.url);
  const queryId =
    url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? null;
  const queryTopic =
    url.searchParams.get("type") ?? url.searchParams.get("topic") ?? null;

  let bodyId: string | null = null;
  let bodyType: string | null = null;
  try {
    const text = await request.text();
    if (text) {
      const json = JSON.parse(text) as {
        action?: string;
        type?: string;
        data?: { id?: string | number };
      };
      bodyType = json.type ?? json.action ?? null;
      if (json.data?.id != null) bodyId = String(json.data.id);
    }
  } catch {
    // body vazio ou não-JSON — tudo bem, MP às vezes só usa query string
  }

  const topic = bodyType ?? queryTopic;
  // Só nos interessam notificações de pagamento.
  if (topic && !topic.includes("payment")) return null;

  return bodyId ?? queryId;
}

export const Route = createFileRoute("/api/public/mercadopago")({
  server: {
    handlers: {
      // MP só envia GET para verificação inicial de URL em alguns casos.
      GET: async () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),

      POST: async ({ request }) => {
        const accessToken = process.env.MP_ACCESS_TOKEN;
        if (!accessToken) {
          console.error("[mp-webhook] MP_ACCESS_TOKEN não configurado");
          // 503 → MP tenta novamente
          return new Response("Webhook indisponível", { status: 503 });
        }

        const mpPaymentId = await extractPaymentId(request);
        if (!mpPaymentId) {
          // Notificação irrelevante (não é de pagamento) — confirma para não retornar.
          return new Response(JSON.stringify({ ignored: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }

        // 1) Confere o pagamento via API do MP (nunca confiar no payload).
        const mpRes = await fetch(
          `https://api.mercadopago.com/v1/payments/${encodeURIComponent(mpPaymentId)}`,
          {
            method: "GET",
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );

        if (mpRes.status === 404) {
          console.warn(
            "[mp-webhook] pagamento não encontrado no MP",
            mpPaymentId,
          );
          // Não tem o que fazer — confirma para o MP parar de tentar.
          return new Response(JSON.stringify({ not_found: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }

        if (!mpRes.ok) {
          const errText = await mpRes.text();
          console.error(
            "[mp-webhook] erro ao consultar MP",
            mpRes.status,
            errText,
          );
          // Erro transitório — devolve 503 para o MP tentar de novo.
          return new Response("Falha ao validar pagamento", { status: 503 });
        }

        const mpPayment = (await mpRes.json()) as MpPayment;

        const externalRef = mpPayment.external_reference;
        if (!externalRef) {
          console.error(
            "[mp-webhook] pagamento sem external_reference",
            mpPayment.id,
          );
          return new Response(JSON.stringify({ ignored: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }

        const { supabaseAdmin } =
          await import("@/integrations/supabase/client.server");

        // Busca o pagamento interno pelo external_reference (id da row em payments).
        const { data: paymentRow, error: fetchErr } = await supabaseAdmin
          .from("payments")
          .select("id, analysis_id, status")
          .eq("id", externalRef)
          .maybeSingle();

        if (fetchErr) {
          console.error("[mp-webhook] erro ao buscar payment", fetchErr);
          return new Response("Erro interno", { status: 503 });
        }

        if (!paymentRow) {
          console.warn(
            "[mp-webhook] payment não encontrado no banco",
            externalRef,
          );
          // Confirma para o MP — não vai resolver com retry.
          return new Response(JSON.stringify({ not_found: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }

        const mapped = mapStatus(mpPayment.status);

        // Idempotência: se já está aprovado e a nova notificação também é
        // aprovado, nada a fazer (o pagamento já foi confirmado).
        if (
          paymentRow.status === mapped.internal &&
          mapped.internal === "aprovado"
        ) {
          return new Response(JSON.stringify({ ok: true, unchanged: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }

        // 2) Atualiza payments.
        const { error: updPayErr } = await supabaseAdmin
          .from("payments")
          .update({
            status: mapped.internal,
            mp_payment_id: String(mpPayment.id),
            metodo:
              mpPayment.payment_method_id ?? mpPayment.payment_type_id ?? null,
          })
          .eq("id", paymentRow.id);

        if (updPayErr) {
          console.error("[mp-webhook] erro ao atualizar payment", updPayErr);
          return new Response("Erro interno", { status: 503 });
        }

        // 3) Atualiza analyses.pago / status. O webhook só CONFIRMA o pagamento;
        //    a IA roda depois, no app (quiz → foto → processamento).
        const analysisUpdate: { pago: boolean; status?: string } = {
          pago: mapped.pago,
        };
        if (mapped.internal === "aprovado") {
          analysisUpdate.status = "aguardando_questionario";
        } else if (mapped.internal === "recusado") {
          analysisUpdate.status = "aguardando_pagamento";
        }

        const { error: updAnalErr } = await supabaseAdmin
          .from("analyses")
          .update(analysisUpdate)
          .eq("id", paymentRow.analysis_id);

        if (updAnalErr) {
          console.error("[mp-webhook] erro ao atualizar analysis", updAnalErr);
          return new Response("Erro interno", { status: 503 });
        }

        console.log(
          "[mp-webhook] processado",
          paymentRow.id,
          mpPayment.status,
          "→",
          mapped.internal,
        );

        return new Response(
          JSON.stringify({ ok: true, status: mapped.internal }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
