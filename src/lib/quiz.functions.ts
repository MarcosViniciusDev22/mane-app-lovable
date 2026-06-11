import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

// Retorna a análise que libera o fluxo: prioriza uma análise paga para não deixar
// uma tentativa pendente mais nova bloquear quem já foi liberado.
export const getMinhaAnalise = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("analyses")
      .select("id, pago, status, respostas_quiz")
      .eq("user_id", userId)
      .order("pago", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return { analysis: data };
  });

const respostasSchema = z.object({
  analysisId: z.string().uuid(),
  respostas: z.record(z.string().min(1).max(64), z.any()),
});

export const salvarRespostasQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => respostasSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Confirma que a análise é do usuário e está paga (defesa em profundidade).
    const { data: analysis, error: fetchErr } = await supabase
      .from("analyses")
      .select("id, pago")
      .eq("id", data.analysisId)
      .eq("user_id", userId)
      .maybeSingle();
    if (fetchErr) throw fetchErr;
    if (!analysis) throw new Error("Análise não encontrada.");
    if (!analysis.pago) throw new Error("Pagamento ainda não confirmado.");

    const { error: updateErr } = await supabase
      .from("analyses")
      .update({
        respostas_quiz: data.respostas,
        status: "quiz_concluido",
      })
      .eq("id", data.analysisId);
    if (updateErr) throw updateErr;

    return { ok: true };
  });
