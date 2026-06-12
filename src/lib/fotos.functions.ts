import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const inputSchema = z.object({
  analysisId: z.string().uuid(),
  fotoTopo: z.string().min(50), // data URL base64 (já comprimida no client)
});

/**
 * Sobe a foto do topo para o bucket PRIVADO durante o checkout.
 * - Confirma que a análise é do usuário e que o quiz foi concluído.
 * - Guarda a foto de forma privada (apenas service role acessa).
 * - Marca foto_uploaded_at e varre fotos órfãs (>30 min).
 * A foto sobrevive à ida ao Mercado Pago e é apagada após a IA processar.
 */
export const salvarFotoTemp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // 1. Confirma posse da análise e que o quiz já foi respondido.
    const { data: analise, error } = await supabase
      .from("analyses")
      .select("id, respostas_quiz")
      .eq("id", data.analysisId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    if (!analise) throw new Error("Análise não encontrada.");
    if (!analise.respostas_quiz)
      throw new Error("Responda o questionário antes de enviar a foto.");

    // 2. Sobe ao bucket privado (admin) e marca o horário.
    const { uploadFotoTemp, varrerFotosOrfas } =
      await import("@/lib/fotos.server");
    await uploadFotoTemp(data.analysisId, data.fotoTopo);

    const { error: updErr } = await supabase
      .from("analyses")
      .update({ foto_uploaded_at: new Date().toISOString() })
      .eq("id", data.analysisId);
    if (updErr) throw updErr;

    // 3. Limpeza oportunista de fotos órfãs de outros checkouts abandonados.
    await varrerFotosOrfas();

    return { ok: true };
  });
