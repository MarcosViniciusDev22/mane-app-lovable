import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * MODO DE TESTE — REMOVER ANTES DO LANÇAMENTO.
 *
 * Atalho para simular o pagamento sem passar pelo Mercado Pago.
 * No fluxo invertido o usuário já está logado e já fez quiz + foto, então aqui
 * apenas marcamos a análise atual como paga e disparamos a geração do
 * cronograma (mesma rotina do webhook: retry + fallback + apaga a foto).
 */
export const liberarAcessoTeste = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    // 1) Acha a análise atual do usuário.
    const { data: analise, error } = await supabase
      .from("analyses")
      .select("id, respostas_quiz, foto_uploaded_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!analise) throw new Error("Nenhuma análise em aberto.");
    if (!analise.respostas_quiz)
      throw new Error("Responda o questionário primeiro.");
    if (!analise.foto_uploaded_at) throw new Error("Envie a foto primeiro.");

    // 2) Marca como paga + registra um payment aprovado (auditoria), via admin.
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("analyses")
      .update({ pago: true, status: "processando" })
      .eq("id", analise.id);
    await supabaseAdmin.from("payments").insert({
      user_id: userId,
      analysis_id: analise.id,
      valor: 19.9,
      status: "aprovado",
      metodo: "dev_bypass",
    });

    // 3) Dispara a geração (idempotente).
    const { gerarCronograma } = await import("@/lib/gerar-cronograma.server");
    const res = await gerarCronograma(analise.id);

    return { ok: true, usouFallback: res.usouFallback };
  });
