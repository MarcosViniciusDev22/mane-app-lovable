import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { z } from "zod";

const inputSchema = z.object({
  analysisId: z.string().uuid(),
  fotoTopo: z.string().min(50), // data URL base64 (foto na memória do navegador)
});

/**
 * Gera o cronograma após o quiz e a foto (fluxo natural, cliente já pago e
 * dentro do app). A tela de processamento chama esta função com a foto que está
 * só na memória do navegador — nada é gravado em storage.
 *
 * Trava de custo: só roda se a análise for do usuário, estiver PAGA e com o
 * questionário respondido. Idempotente: se já há cronograma, não refaz.
 */
export const analisarCabelo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // 1. Valida a análise (dona, paga, com quiz).
    const { data: analise, error } = await supabase
      .from("analyses")
      .select("id, respostas_quiz, pago")
      .eq("id", data.analysisId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    if (!analise) throw new Error("Análise não encontrada.");
    if (!analise.pago) throw new Error("Pagamento não confirmado.");
    if (!analise.respostas_quiz)
      throw new Error("Questionário ainda não foi respondido.");

    // 2. Idempotência: se já existe cronograma, garante status pronto e retorna.
    const { data: jaExiste } = await supabase
      .from("schedules")
      .select("id")
      .eq("analysis_id", data.analysisId)
      .limit(1)
      .maybeSingle();
    if (jaExiste) {
      await supabase
        .from("analyses")
        .update({ status: "pronto" })
        .eq("id", data.analysisId);
      return { ok: true, jaExistia: true };
    }

    // 3. Carrega o catálogo permitido (produtos ativos + regras de ingredientes).
    //    A IA só pode recomendar produtos desta lista; os ids são validados depois.
    const [{ data: produtos }, { data: regras }] = await Promise.all([
      supabase
        .from("produtos")
        .select(
          "id, categoria, criterio_tecnico, nome_produto, descricao_produto, faixa_preco, preco_referencia, perfil_aplicavel, link_afiliado, ativo, created_at",
        )
        .eq("ativo", true),
      supabase.from("regras_produto").select("id, tipo, regra, contexto"),
    ]);

    // 4. Chama a IA (retry dentro do orçamento, sem fallback) com a foto da memória.
    const { gerarConteudoIA } = await import("@/lib/gerar-cronograma.server");
    const resultado = await gerarConteudoIA(
      analise.respostas_quiz,
      data.fotoTopo,
      produtos ?? [],
      regras ?? [],
    );

    // 5. Salva o cronograma. UNIQUE(analysis_id) protege contra duplicidade.
    const { error: errCron } = await supabase.from("schedules").insert({
      user_id: userId,
      analysis_id: data.analysisId,
      conteudo: resultado as unknown as Json,
    });
    if (errCron && errCron.code !== "23505") throw errCron;

    // 6. Marca a análise como pronta (com resumo).
    await supabase
      .from("analyses")
      .update({
        perfil_capilar: String(resultado.perfil_capilar ?? "").slice(0, 2000),
        diagnostico: String(resultado.diagnostico ?? "").slice(0, 5000),
        status: "pronto",
      })
      .eq("id", data.analysisId);

    return { ok: true };
  });
