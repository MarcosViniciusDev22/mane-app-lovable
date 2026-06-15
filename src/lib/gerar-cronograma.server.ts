// Módulo PURO de IA (server-only): recebe respostas do quiz + foto (base64) e
// devolve o conteúdo do cronograma. Não toca no banco nem em storage — quem
// orquestra (valida pago, salva) é analisarCabelo em analise.functions.ts.
//
// .server.ts nunca vai para o bundle do cliente; mesmo assim é importado
// dinamicamente dentro do serverFn, então a ANTHROPIC_API_KEY nunca vaza.

// Orçamento total de geração: a função do Vercel tem maxDuration 60s; deixamos
// folga (~5s) para os writes no banco depois da IA. Tentamos a IA repetidamente
// dentro desse orçamento até conseguir um JSON válido — sem fallback estático.
const ORCAMENTO_TOTAL_MS = 55_000;
// Tempo mínimo que uma tentativa precisa para valer a pena começar.
const TEMPO_MINIMO_TENTATIVA_MS = 8_000;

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

function extrairBase64(dataUrl: string): { media_type: string; data: string } {
  const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
  if (!m) return { media_type: "image/jpeg", data: dataUrl };
  return { media_type: m[1], data: m[2] };
}

async function chamarClaude(
  respostasQuiz: unknown,
  fotoTopo: string,
  timeoutMs: number,
): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY não configurada.");

  const topo = extrairBase64(fotoTopo);

  const body = {
    model: "claude-opus-4-8",
    // Teto máximo do modelo: o JSON do cronograma nunca trunca por falta de tokens.
    max_tokens: 128000,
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
  const t = setTimeout(() => controller.abort(), timeoutMs);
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

/**
 * Chama a IA repetidamente, dentro do orçamento total da função, até obter um
 * JSON válido do cronograma. NÃO há fallback estático: se nenhuma tentativa der
 * certo no tempo disponível, lança erro (o chamador propaga e a tela mostra
 * "tentar novamente"). Os dados (respostas do quiz) já estão salvos no banco e
 * são reaproveitados a cada tentativa. Não toca no banco; quem salva é o
 * chamador (analisarCabelo).
 */
export async function gerarConteudoIA(
  respostasQuiz: unknown,
  fotoTopo: string,
): Promise<Record<string, unknown>> {
  const prazoFinal = Date.now() + ORCAMENTO_TOTAL_MS;
  let tentativa = 0;
  let ultimoErro: unknown = null;

  while (Date.now() < prazoFinal) {
    const restante = prazoFinal - Date.now();
    if (restante < TEMPO_MINIMO_TENTATIVA_MS) break;
    tentativa++;
    const t0 = Date.now();
    try {
      // Cada tentativa pode usar todo o tempo restante do orçamento.
      const texto = await chamarClaude(respostasQuiz, fotoTopo, restante);
      const parsed = parseJsonSeguro(texto);
      const ms = Date.now() - t0;
      if (parsed) {
        console.log(
          `[analise] IA respondeu em ${ms}ms (tentativa ${tentativa})`,
        );
        return parsed;
      }
      ultimoErro = new Error("JSON inválido da IA");
      console.error(`[analise] IA respondeu mas JSON inválido (${ms}ms)`);
    } catch (err) {
      ultimoErro = err;
      const ms = Date.now() - t0;
      console.error(
        `[analise] IA falhou (${ms}ms, tentativa ${tentativa}):`,
        err,
      );
    }
  }

  console.error(
    `[analise] esgotou o orçamento sem JSON válido (${tentativa} tentativa(s))`,
  );
  throw new Error(
    `Não foi possível gerar o cronograma após ${tentativa} tentativa(s): ${
      ultimoErro instanceof Error ? ultimoErro.message : String(ultimoErro)
    }`,
  );
}
