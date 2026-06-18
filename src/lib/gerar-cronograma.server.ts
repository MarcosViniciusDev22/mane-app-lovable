// Módulo PURO de IA (server-only): recebe respostas do quiz + foto (base64) +
// o catálogo de produtos permitidos e devolve o conteúdo do cronograma. Não
// toca no banco nem em storage — quem orquestra (valida pago, busca produtos,
// salva) é analisarCabelo em analise.functions.ts.
//
// .server.ts nunca vai para o bundle do cliente; mesmo assim é importado
// dinamicamente dentro do serverFn, então a ANTHROPIC_API_KEY nunca vaza.

import type { Tables } from "@/integrations/supabase/types";

// Orçamento total de geração: a função do Vercel tem maxDuration 60s; deixamos
// folga (~5s) para os writes no banco depois da IA. Tentamos a IA repetidamente
// dentro desse orçamento até conseguir um JSON válido — sem fallback estático.
const ORCAMENTO_TOTAL_MS = 55_000;
// Tempo mínimo que uma tentativa precisa para valer a pena começar.
const TEMPO_MINIMO_TENTATIVA_MS = 8_000;

export type ProdutoCatalogo = Tables<"produtos">;
export type RegraProduto = Tables<"regras_produto">;

const SISTEMA = `Você é o especialista capilar do Maneapp. Analise as respostas do questionário e UMA foto do topo da cabeça (vista de cima) de um homem, e produza um cronograma capilar personalizado, fundamentado em tricologia.

COMO PENSAR: considere porosidade e estrutura (fios finos pesam e oleosificam rápido; grossos pedem mais hidratação; química aumenta porosidade); equilíbrio do couro (oleosidade excessiva muitas vezes vem de lavagem frequente demais - efeito rebote); os três pilares (hidratação repõe água; nutrição repõe óleos; reconstrução repõe massa, usar com parcimônia). Para queda: diferencie queda por agressão (reversível) de calvície/afinamento (pede acompanhamento profissional - NUNCA prometa reverter calvície). Para oleosidade: reduza lavagem gradualmente, avisando que a oleosidade pode aumentar na adaptação. O cronograma DEVE caber no tempo que o cliente disse ter na pergunta sobre tempo disponível.

USE A FOTO DO TOPO para confirmar ou ajustar o que o questionário disse: densidade capilar, padrão e eventual afinamento/entradas no topo e na coroa, oleosidade e brilho do couro, estrutura e espessura dos fios. Se a foto estiver ruim ou contradisser o questionário, pondere e baseie-se no questionário.

REGRA DE OURO: priorize ACERTAR, não impressionar. Se os dados forem ambíguos ou insuficientes, NÃO force diagnóstico elaborado - recue para um protocolo padrão seguro (shampoo dias alternados, condicionador nas pontas, hidratação 1x semana, leave-in leve, bons hábitos).

TOM: especialista que fala de homem pra homem, direto, sem jargão acadêmico.

REGRAS PARA RECOMENDAÇÃO DE PRODUTOS (OBRIGATÓRIAS):
1. Você só pode recomendar produtos que estão na LISTA DE PRODUTOS DISPONÍVEIS fornecida na mensagem do usuário. NUNCA invente, sugira ou mencione produtos fora dessa lista, mesmo que pareçam mais adequados.
2. Para cada categoria necessária no cronograma deste cliente, escolha o produto mais adequado dentro da faixa de preço apropriada, considerando o perfil identificado (cada produto traz o "perfil" a que pertence).
3. Sempre que possível, ofereça uma opção de cada faixa de preço (custo-beneficio, intermediario, premium) para o cliente escolher.
4. Nunca recomende um produto que viole o "criterio" descrito para aquela categoria nem as REGRAS GERAIS DE INGREDIENTES.
5. Se nenhum produto da lista atender ao perfil específico do cliente, recomende a opção mais próxima disponível e seja transparente sobre isso no texto.
6. Referencie cada produto recomendado pelo campo "id" EXATO da lista — nunca pelo nome. O texto explicativo (linguagem natural para o cliente) é separado da referência estruturada do produto.

CAMPOS "diagnostico" E "solucao" (são diferentes e complementares):
- "diagnostico": o que está acontecendo com o cabelo/couro hoje e por quê (a leitura do problema).
- "solucao": o que vamos FAZER para resolver — a estratégia, em linguagem de homem pra homem, ligando o diagnóstico ao cronograma (ex.: "vamos espaçar as lavagens pra controlar a oleosidade, reforçar hidratação 1x na semana e tratar as pontas"). Não liste os dias aqui (isso é o cronograma); é o raciocínio da solução.

TAMANHO DA RESPOSTA (OBRIGATÓRIO — NÃO EXCEDA). Seja direto e conciso; nada de textos longos ou repetição entre campos:
- perfil_capilar: no máximo 2 frases.
- diagnostico: no máximo 4 frases.
- solucao: no máximo 4 frases.
- objetivo_principal: 1 frase.
- cronograma_semanal: no máximo 7 dias; cada dia com no máximo 3 tarefas; cada "detalhe" com no máximo 1 frase curta.
- categorias: no máximo 4; "texto_explicativo" com no máximo 2 frases.
- dicas_extras: no máximo 4 itens, 1 frase cada.
- aviso_queda e expectativa: no máximo 2 frases cada.

Responda APENAS com JSON válido, sem texto antes ou depois, nesta estrutura:
{
  "nome_cliente": "",
  "perfil_capilar": "",
  "diagnostico": "",
  "solucao": "",
  "objetivo_principal": "",
  "cronograma_semanal": [{"dia":"","tarefas":[{"etapa":"","detalhe":""}]}],
  "categorias": [
    {
      "categoria": "",
      "texto_explicativo": "",
      "produtos_recomendados": [{"produto_id":"","faixa":"custo-beneficio | intermediario | premium"}]
    }
  ],
  "dicas_extras": [],
  "aviso_queda": "",
  "expectativa": ""
}`;

function extrairBase64(dataUrl: string): { media_type: string; data: string } {
  const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
  if (!m) return { media_type: "image/jpeg", data: dataUrl };
  return { media_type: m[1], data: m[2] };
}

// Lista de produtos formatada para o prompt — uma linha por produto, com o id
// EXATO que a IA deve devolver. Sem o id, a IA não tem como referenciar.
function montarListaProdutos(produtos: ProdutoCatalogo[]): string {
  if (produtos.length === 0) return "(nenhum produto cadastrado)";
  return produtos
    .map((p) => {
      const perfis = (p.perfil_aplicavel ?? []).join(", ");
      const desc = p.descricao_produto ? ` ${p.descricao_produto}` : "";
      const preco = p.preco_referencia ? `, ${p.preco_referencia}` : "";
      return (
        `- id:${p.id} | perfil:${perfis} | categoria:${p.categoria} | ` +
        `faixa:${p.faixa_preco} | ${p.nome_produto}${desc} (${p.faixa_preco}${preco})\n` +
        `  criterio: ${p.criterio_tecnico}`
      );
    })
    .join("\n");
}

function montarRegras(regras: RegraProduto[]): string {
  if (regras.length === 0) return "(sem regras cadastradas)";
  const fmt = (r: RegraProduto) =>
    r.contexto ? `- ${r.regra} [${r.contexto}]` : `- ${r.regra}`;
  const proibidos = regras.filter((r) => r.tipo === "proibido").map(fmt);
  const valorizados = regras.filter((r) => r.tipo === "valorizado").map(fmt);
  return (
    `Proibidos (eliminam o produto):\n${proibidos.join("\n")}\n\n` +
    `Valorizados (preferir):\n${valorizados.join("\n")}`
  );
}

async function chamarClaude(
  respostasQuiz: unknown,
  fotoTopo: string,
  contextoProdutos: string,
  timeoutMs: number,
): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY não configurada.");

  const topo = extrairBase64(fotoTopo);

  const body = {
    // Sonnet 4.6: bem mais rápido que o Opus, cabe folgado no orçamento de 55s
    // (o Opus às vezes estourava o tempo em perfis mais longos) e dá conta da
    // tarefa estruturada com visão.
    model: "claude-sonnet-4-6",
    // Folga de sobra para o JSON do cronograma. NÃO usar o teto do modelo aqui:
    // além de desnecessário, max_tokens acima do limite do Sonnet (64k) faz a
    // API recusar com 400.
    max_tokens: 16000,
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
              "\n\n" +
              contextoProdutos +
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

// Pós-processamento: a IA referencia produtos por id. Validamos cada id contra
// o catálogo enviado (descarta inventados, sem quebrar o cronograma) e
// enriquecemos cada item com nome/descrição/faixa/preço, para a aba Produtos
// renderizar direto, sem novo lookup por texto. Resolução é SEMPRE por id.
function validarEnriquecerProdutos(
  conteudo: Record<string, unknown>,
  produtos: ProdutoCatalogo[],
): { descartados: number; validos: number } {
  const porId = new Map(produtos.map((p) => [p.id, p]));
  let descartados = 0;
  let validos = 0;

  const categoriasRaw = Array.isArray(conteudo.categorias)
    ? (conteudo.categorias as Array<Record<string, unknown>>)
    : [];

  const categorias = categoriasRaw
    .map((cat) => {
      const itensRaw = Array.isArray(cat.produtos_recomendados)
        ? (cat.produtos_recomendados as Array<Record<string, unknown>>)
        : [];
      const itens = itensRaw
        .map((item) => {
          const id = typeof item.produto_id === "string" ? item.produto_id : "";
          const prod = porId.get(id);
          if (!prod) {
            descartados++;
            return null;
          }
          validos++;
          return {
            produto_id: prod.id,
            categoria: prod.categoria,
            nome_produto: prod.nome_produto,
            descricao_produto: prod.descricao_produto,
            faixa_preco: prod.faixa_preco,
            preco_referencia: prod.preco_referencia,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      return {
        categoria: typeof cat.categoria === "string" ? cat.categoria : "",
        texto_explicativo:
          typeof cat.texto_explicativo === "string"
            ? cat.texto_explicativo
            : "",
        produtos_recomendados: itens,
      };
    })
    // Categoria sem nenhum produto válido não vale a pena exibir.
    .filter((cat) => cat.produtos_recomendados.length > 0);

  conteudo.categorias = categorias;
  return { descartados, validos };
}

/**
 * Chama a IA repetidamente, dentro do orçamento total da função, até obter um
 * JSON válido do cronograma. NÃO há fallback estático: se nenhuma tentativa der
 * certo no tempo disponível, lança erro (o chamador propaga e a tela mostra
 * "tentar novamente"). Os dados (respostas do quiz) já estão salvos no banco e
 * são reaproveitados a cada tentativa. Não toca no banco; quem salva é o
 * chamador (analisarCabelo).
 *
 * `produtos` e `regras` são o catálogo permitido (buscado pelo chamador). A IA
 * só pode recomendar produtos dessa lista; os ids retornados são validados aqui.
 */
export async function gerarConteudoIA(
  respostasQuiz: unknown,
  fotoTopo: string,
  produtos: ProdutoCatalogo[],
  regras: RegraProduto[],
): Promise<Record<string, unknown>> {
  const contextoProdutos =
    'LISTA DE PRODUTOS DISPONÍVEIS (use o "id" EXATO na resposta):\n' +
    montarListaProdutos(produtos) +
    "\n\nREGRAS GERAIS DE INGREDIENTES:\n" +
    montarRegras(regras);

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
      const texto = await chamarClaude(
        respostasQuiz,
        fotoTopo,
        contextoProdutos,
        restante,
      );
      const parsed = parseJsonSeguro(texto);
      const ms = Date.now() - t0;
      if (parsed) {
        const { descartados, validos } = validarEnriquecerProdutos(
          parsed,
          produtos,
        );
        console.log(
          `[analise] IA respondeu em ${ms}ms (tentativa ${tentativa}); ` +
            `produtos válidos: ${validos}, descartados: ${descartados}`,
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
