import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const inputSchema = z.object({
  analysisId: z.string().uuid(),
  fotoTopo: z.string().min(50), // data URL base64
  fotoRosto: z.string().min(50),
});

const SISTEMA = `Você é o especialista capilar do Maneapp. Analise as respostas do questionário e as duas fotos (topo da cabeça e rosto de frente) de um homem, e produza um cronograma capilar personalizado, fundamentado em tricologia.

COMO PENSAR: considere porosidade e estrutura (fios finos pesam e oleosificam rápido; grossos pedem mais hidratação; química aumenta porosidade); equilíbrio do couro (oleosidade excessiva muitas vezes vem de lavagem frequente demais - efeito rebote); os três pilares (hidratação repõe água; nutrição repõe óleos; reconstrução repõe massa, usar com parcimônia). Para queda: diferencie queda por agressão (reversível) de calvície/afinamento (pede acompanhamento profissional - NUNCA prometa reverter calvície). Para oleosidade: reduza lavagem gradualmente, avisando que a oleosidade pode aumentar na adaptação. O cronograma DEVE caber no tempo que o cliente disse ter na pergunta 16.

USE AS FOTOS para confirmar ou ajustar o que o questionário disse (densidade, entradas, oleosidade, descamação). Se a foto estiver ruim ou contradisser, pondere e baseie-se no questionário.

REGRA DE OURO: priorize ACERTAR, não impressionar. Se os dados forem ambíguos ou insuficientes, NÃO force diagnóstico elaborado - recue para um protocolo padrão seguro (shampoo dias alternados, condicionador nas pontas, hidratação 1x semana, leave-in leve, bons hábitos).

TOM: especialista que fala de homem pra homem, direto, sem jargão acadêmico.

PRODUTOS: recomende produtos de qualidade adequados ao caso (Kérastase, Keune, L'Oréal, Pantene, Dove, Wella). Para cada etapa, uma opção premium e uma intermediária, com como usar.

Responda APENAS com JSON válido, sem texto antes ou depois, nesta estrutura:
{
  "nome_cliente": "",
  "perfil_capilar": "",
  "diagnostico": "",
  "objetivo_principal": "",
  "cronograma_semanal": [{"dia":"","tarefas":[{"etapa":"","detalhe":""}]}],
  "produtos_recomendados": [{"tipo":"","premium":"","intermediario":"","como_usar":"","link_afiliado":""}],
  "dicas_extras": [],
  "aviso_queda": "",
  "expectativa": ""
}`;

const PROTOCOLO_PADRAO = {
  nome_cliente: "",
  perfil_capilar: "Protocolo padrão seguro",
  diagnostico:
    "Não foi possível chegar a um diagnóstico detalhado com os dados enviados. Seguimos com uma rotina equilibrada e segura que funciona para a maioria dos casos. Reenvie fotos com melhor iluminação para uma análise mais precisa.",
  objetivo_principal: "Equilíbrio e saúde geral do cabelo",
  cronograma_semanal: [
    { dia: "Segunda", tarefas: [{ etapa: "Lavagem", detalhe: "Shampoo suave + condicionador apenas nas pontas" }] },
    { dia: "Terça", tarefas: [{ etapa: "Descanso", detalhe: "Apenas leave-in leve, sem lavar" }] },
    { dia: "Quarta", tarefas: [{ etapa: "Lavagem", detalhe: "Shampoo suave + hidratação (deixe agir 5 min) + condicionador nas pontas" }] },
    { dia: "Quinta", tarefas: [{ etapa: "Descanso", detalhe: "Sem lavar" }] },
    { dia: "Sexta", tarefas: [{ etapa: "Lavagem", detalhe: "Shampoo + condicionador nas pontas" }] },
    { dia: "Sábado", tarefas: [{ etapa: "Descanso", detalhe: "Sem lavar" }] },
    { dia: "Domingo", tarefas: [{ etapa: "Descanso", detalhe: "Sem lavar" }] },
  ],
  produtos_recomendados: [
    {
      tipo: "Shampoo",
      premium: "Kérastase Bain Densité",
      intermediario: "L'Oréal Elseve Reconstrução",
      como_usar: "Massageie o couro cabeludo por 1 min, enxágue bem.",
      link_afiliado: "",
    },
    {
      tipo: "Condicionador",
      premium: "Kérastase Ciment Anti-Usure",
      intermediario: "Pantene Restauração",
      como_usar: "Aplique do meio para as pontas, deixe 2 min e enxágue.",
      link_afiliado: "",
    },
    {
      tipo: "Hidratação",
      premium: "Keune Care Vital Nutrition Mask",
      intermediario: "Dove Reconstrução Completa",
      como_usar: "Após o shampoo, aplique nas pontas e meios, deixe 5 min.",
      link_afiliado: "",
    },
    {
      tipo: "Leave-in",
      premium: "Kérastase Nutritive 8H Magic Night",
      intermediario: "Wella SP Luxe Oil",
      como_usar: "Cabelo úmido, 1 a 2 gotas distribuídas com pente.",
      link_afiliado: "",
    },
  ],
  dicas_extras: [
    "Beba água ao longo do dia.",
    "Evite água muito quente na cabeça.",
    "Durma com fronha de cetim para reduzir atrito.",
  ],
  aviso_queda:
    "Se notar aumento de queda ou afinamento progressivo, procure um dermatologista. Cronograma não substitui acompanhamento médico.",
  expectativa:
    "Resultados visíveis em 4 a 8 semanas seguindo a rotina. Constância vale mais que intensidade.",
};

function extrairBase64(dataUrl: string): { media_type: string; data: string } {
  const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!m) {
    return { media_type: "image/jpeg", data: dataUrl };
  }
  return { media_type: m[1], data: m[2] };
}

async function chamarClaude(respostasQuiz: unknown, fotoTopo: string, fotoRosto: string) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY não configurada.");

  const topo = extrairBase64(fotoTopo);
  const rosto = extrairBase64(fotoRosto);

  const body = {
    model: "claude-opus-4-8",
    max_tokens: 4000,
    system: SISTEMA,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: "Foto 1 — TOPO DA CABEÇA (vista de cima):" },
          { type: "image", source: { type: "base64", media_type: topo.media_type, data: topo.data } },
          { type: "text", text: "Foto 2 — ROSTO DE FRENTE (mostra linha do cabelo):" },
          { type: "image", source: { type: "base64", media_type: rosto.media_type, data: rosto.data } },
          {
            type: "text",
            text:
              "Respostas do questionário (JSON):\n" +
              JSON.stringify(respostasQuiz, null, 2) +
              "\n\nGere agora o cronograma seguindo as instruções do sistema. Responda APENAS com o JSON.",
          },
        ],
      },
    ],
  };

  const resp = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!resp.ok) {
    const txt = await resp.text().catch(() => "");
    throw new Error(`Claude API ${resp.status}: ${txt.slice(0, 500)}`);
  }
  const json = (await resp.json()) as { content?: Array<{ type: string; text?: string }> };
  const texto = (json.content ?? [])
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text!)
    .join("\n")
    .trim();
  return texto;
}

function parseJsonSeguro(texto: string): unknown | null {
  if (!texto) return null;
  // Tenta limpar cercas de código (```json ... ```)
  let limpo = texto.trim();
  if (limpo.startsWith("```")) {
    limpo = limpo.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  }
  // Recorta do primeiro { ao último }
  const inicio = limpo.indexOf("{");
  const fim = limpo.lastIndexOf("}");
  if (inicio === -1 || fim === -1 || fim <= inicio) return null;
  const candidato = limpo.slice(inicio, fim + 1);
  try {
    return JSON.parse(candidato);
  } catch {
    return null;
  }
}

export const analisarCabelo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // 1. Valida análise do usuário e pagamento.
    const { data: analise, error: errAnalise } = await supabase
      .from("analyses")
      .select("id, pago, respostas_quiz")
      .eq("id", data.analysisId)
      .eq("user_id", userId)
      .maybeSingle();
    if (errAnalise) throw errAnalise;
    if (!analise) throw new Error("Análise não encontrada.");
    if (!analise.pago) throw new Error("Pagamento não confirmado.");
    if (!analise.respostas_quiz) throw new Error("Questionário ainda não foi respondido.");

    // 2. Chama Claude, com 1 retry; se falhar, protocolo padrão.
    let resultado: any = null;
    let usouFallback = false;
    for (let tentativa = 0; tentativa < 2; tentativa++) {
      try {
        const texto = await chamarClaude(analise.respostas_quiz, data.fotoTopo, data.fotoRosto);
        const parsed = parseJsonSeguro(texto);
        if (parsed && typeof parsed === "object") {
          resultado = parsed;
          break;
        }
      } catch (err) {
        console.error(`[analisar-cabelo] tentativa ${tentativa + 1} falhou:`, err);
      }
    }
    if (!resultado) {
      resultado = PROTOCOLO_PADRAO;
      usouFallback = true;
    }

    // 3. Salva na tabela analyses (campos perfil_capilar, diagnostico, status).
    const { error: errUpd } = await supabase
      .from("analyses")
      .update({
        perfil_capilar: String(resultado.perfil_capilar ?? "").slice(0, 2000),
        diagnostico: String(resultado.diagnostico ?? "").slice(0, 5000),
        status: "pronto",
      })
      .eq("id", data.analysisId);
    if (errUpd) throw errUpd;

    // 4. Salva cronograma na tabela schedules.
    const { error: errCron } = await supabase
      .from("schedules")
      .insert({
        user_id: userId,
        analysis_id: data.analysisId,
        conteudo: resultado,
      });
    if (errCron) throw errCron;

    // 5. As fotos NUNCA são persistidas — saem de escopo aqui.

    return { ok: true, usouFallback };
  });
