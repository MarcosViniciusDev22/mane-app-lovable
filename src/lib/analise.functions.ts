import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const inputSchema = z.object({
  analysisId: z.string().uuid(),
});

/**
 * Rede de segurança da entrega pós-pagamento.
 *
 * O caminho normal é o webhook do Mercado Pago disparar a geração assim que
 * confirma o pagamento. Esta função é o segundo caminho: a tela de
 * processamento a chama enquanto espera, cobrindo o caso raro de o webhook
 * ter falhado por completo.
 *
 * Trava de custo: só dispara a IA se a análise for do usuário, estiver PAGA
 * e ainda não tiver cronograma. Nunca roda antes do pagamento confirmado.
 */
export const garantirCronograma = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: analise, error } = await supabase
      .from("analyses")
      .select("id, pago, status")
      .eq("id", data.analysisId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    if (!analise) throw new Error("Análise não encontrada.");

    // Sem pagamento confirmado: não faz nada (não revela erro ao cliente).
    if (!analise.pago)
      return { ok: true, status: analise.status, disparado: false };

    // Já pronto: nada a fazer.
    if (analise.status === "pronto")
      return { ok: true, status: "pronto", disparado: false };

    // Pago mas ainda não pronto → garante a geração (idempotente lá dentro).
    const { gerarCronograma } = await import("@/lib/gerar-cronograma.server");
    const res = await gerarCronograma(data.analysisId);
    return {
      ok: true,
      status: "pronto",
      disparado: true,
      usouFallback: res.usouFallback,
    };
  });
