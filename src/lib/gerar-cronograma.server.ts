// Módulo PURO de IA (server-only): recebe respostas do quiz + foto (base64) e
// devolve o conteúdo do cronograma. Não toca no banco nem em storage — quem
// orquestra (valida pago, salva) é analisarCabelo em analise.functions.ts.
//
// .server.ts nunca vai para o bundle do cliente; mesmo assim é importado
// dinamicamente dentro do serverFn, então a ANTHROPIC_API_KEY nunca vaza.

// Sonnet responde em ~10-15s. 2 tentativas com 25s cada cabem no orçamento de
// 60s da função; com saída estruturada a 1ª já costuma resolver.
const TIMEOUT_IA_MS = 25_000;
const MAX_TENTATIVAS = 2;

const SISTEMA = `Você é o especialista capilar do Maneapp. Analise as respostas do questionário e UMA foto do topo da cabeça (vista de cima) de um homem, e produza um cronograma capilar personalizado, fundamentado em tricologia.

COMO PENSAR: considere porosidade e estrutura (fios finos pesam e oleosificam rápido; grossos pedem mais hidratação; química aumenta porosidade); equilíbrio do couro (oleosidade excessiva muitas vezes vem de lavagem frequente demais - efeito rebote); os três pilares (hidratação repõe água; nutrição repõe óleos; reconstrução repõe massa, usar com parcimônia). Para queda: diferencie queda por agressão (reversível) de calvície/afinamento (pede acompanhamento profissional - NUNCA prometa reverter calvície). Para oleosidade: reduza lavagem gradualmente, avisando que a oleosidade pode aumentar na adaptação. O cronograma DEVE caber no tempo que o cliente disse ter na pergunta sobre tempo disponível.

USE A FOTO DO TOPO para confirmar ou ajustar o que o questionário disse: densidade capilar, padrão e eventual afinamento/entradas no topo e na coroa, oleosidade e brilho do couro, estrutura e espessura dos fios. Se a foto estiver ruim ou contradisser o questionário, pondere e baseie-se no questionário.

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
    "Seguimos com uma rotina equilibrada e segura que funciona para a maioria dos casos, montada a partir das suas respostas. É um ponto de partida sólido para a saúde do seu cabelo.",
  objetivo_principal: "Equilíbrio e saúde geral do cabelo",
  cronograma_semanal: [
    {
      dia: "Segunda",
      tarefas: [
        {
          etapa: "Lavagem",
          detalhe: "Shampoo suave + condicionador apenas nas pontas",
        },
      ],
    },
    {
      dia: "Terça",
      tarefas: [
        { etapa: "Descanso", detalhe: "Apenas leave-in leve, sem lavar" },
      ],
    },
    {
      dia: "Quarta",
      tarefas: [
        {
          etapa: "Lavagem",
          detalhe:
            "Shampoo suave + hidratação (deixe agir 5 min) + condicionador nas pontas",
        },
      ],
    },
    { dia: "Quinta", tarefas: [{ etapa: "Descanso", detalhe: "Sem lavar" }] },
    {
      dia: "Sexta",
      tarefas: [
        { etapa: "Lavagem", detalhe: "Shampoo + condicionador nas pontas" },
      ],
    },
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
  const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
  if (!m) return { media_type: "image/jpeg", data: dataUrl };
  return { media_type: m[1], data: m[2] };
}

// Schema da saída estruturada: a API GARANTE um JSON válido nesta forma,
// eliminando o ponto de falha de "parsear texto livre". additionalProperties:false
// e todos os campos em required (exigência da saída estruturada).
const CRONOGRAMA_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    nome_cliente: { type: "string" },
    perfil_capilar: { type: "string" },
    diagnostico: { type: "string" },
    objetivo_principal: { type: "string" },
    cronograma_semanal: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          dia: { type: "string" },
          tarefas: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                etapa: { type: "string" },
                detalhe: { type: "string" },
              },
              required: ["etapa", "detalhe"],
            },
          },
        },
        required: ["dia", "tarefas"],
      },
    },
    produtos_recomendados: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          tipo: { type: "string" },
          premium: { type: "string" },
          intermediario: { type: "string" },
          como_usar: { type: "string" },
          link_afiliado: { type: "string" },
        },
        required: [
          "tipo",
          "premium",
          "intermediario",
          "como_usar",
          "link_afiliado",
        ],
      },
    },
    dicas_extras: { type: "array", items: { type: "string" } },
    aviso_queda: { type: "string" },
    expectativa: { type: "string" },
  },
  required: [
    "nome_cliente",
    "perfil_capilar",
    "diagnostico",
    "objetivo_principal",
    "cronograma_semanal",
    "produtos_recomendados",
    "dicas_extras",
    "aviso_queda",
    "expectativa",
  ],
};

async function chamarClaude(
  respostasQuiz: unknown,
  fotoTopo: string,
): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY não configurada.");

  const topo = extrairBase64(fotoTopo);

  const body = {
    model: "claude-sonnet-4-6",
    // Folga para o JSON completo não truncar (truncar = JSON inválido = fallback).
    max_tokens: 8000,
    // Saída estruturada: a API força o JSON a obedecer o schema.
    output_config: {
      format: { type: "json_schema", schema: CRONOGRAMA_SCHEMA },
    },
    system: SISTEMA,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: "Foto — TOPO DA CABEÇA (vista de cima):" },
          {
            type: "image",
            source: {
              type: "base64",
              media_type: topo.media_type,
              data: topo.data,
            },
          },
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

  // Timeout para não estourar o orçamento da função.
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), TIMEOUT_IA_MS);
  let resp: Response;
  try {
    resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(t);
  }

  if (!resp.ok) {
    const txt = await resp.text().catch(() => "");
    throw new Error(`Claude API ${resp.status}: ${txt.slice(0, 500)}`);
  }
  const json = (await resp.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  return (json.content ?? [])
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text!)
    .join("\n")
    .trim();
}

function parseJsonSeguro(texto: string): Record<string, unknown> | null {
  if (!texto) return null;
  let limpo = texto.trim();
  if (limpo.startsWith("```")) {
    limpo = limpo
      .replace(/^```(?:json)?/i, "")
      .replace(/```$/i, "")
      .trim();
  }
  const inicio = limpo.indexOf("{");
  const fim = limpo.lastIndexOf("}");
  if (inicio === -1 || fim === -1 || fim <= inicio) return null;
  try {
    const parsed = JSON.parse(limpo.slice(inicio, fim + 1));
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export type ConteudoGerado = {
  resultado: Record<string, unknown>;
  usouFallback: boolean;
};

/**
 * Chama a IA (com retry) e devolve o conteúdo do cronograma. Se a IA falhar em
 * todas as tentativas, devolve o PROTOCOLO_PADRAO (fallback) — sempre retorna
 * algo. Não toca no banco; quem salva é o chamador (analisarCabelo).
 */
export async function gerarConteudoIA(
  respostasQuiz: unknown,
  fotoTopo: string,
): Promise<ConteudoGerado> {
  for (let tentativa = 1; tentativa <= MAX_TENTATIVAS; tentativa++) {
    const t0 = Date.now();
    try {
      const texto = await chamarClaude(respostasQuiz, fotoTopo);
      const parsed = parseJsonSeguro(texto);
      const ms = Date.now() - t0;
      if (parsed) {
        console.log(
          `[analise] IA respondeu em ${ms}ms (tentativa ${tentativa})`,
        );
        return { resultado: parsed, usouFallback: false };
      }
      console.error(`[analise] IA respondeu mas JSON inválido (${ms}ms)`);
    } catch (err) {
      const ms = Date.now() - t0;
      console.error(
        `[analise] IA falhou (${ms}ms, tentativa ${tentativa}):`,
        err,
      );
    }
  }
  console.warn("[analise] usando PROTOCOLO_PADRAO (fallback)");
  return { resultado: { ...PROTOCOLO_PADRAO }, usouFallback: true };
}
