import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

// Retorna a análise que guia o FUNIL (quiz → fotos → pagamento → processamento).
// No fluxo invertido, é sempre a jornada mais recente do usuário — assim um
// cliente que já comprou antes recomeça numa análise nova, sem cair na antiga.
// (A tela /app usa getMeuCronograma, uma query separada, para exibir o pronto.)
export const getMinhaAnalise = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("analyses")
      .select("id, pago, status, respostas_quiz, foto_uploaded_at")
      .eq("user_id", userId)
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

    // No fluxo invertido o quiz acontece ANTES do pagamento.
    // Confirma apenas que a análise é do usuário (sem exigir pago).
    const { data: analysis, error: fetchErr } = await supabase
      .from("analyses")
      .select("id")
      .eq("id", data.analysisId)
      .eq("user_id", userId)
      .maybeSingle();
    if (fetchErr) throw fetchErr;
    if (!analysis) throw new Error("Análise não encontrada.");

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
