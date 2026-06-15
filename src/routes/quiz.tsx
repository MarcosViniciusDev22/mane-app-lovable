import {
  createFileRoute,
  useNavigate,
  useSearch,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { z } from "zod";
import { getMinhaAnalise, salvarRespostasQuiz } from "@/lib/quiz.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  // Vem do back_url do Mercado Pago após o pagamento.
  pagamento: z.enum(["sucesso", "pendente"]).optional(),
});

export const Route = createFileRoute("/quiz")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Diagnóstico Capilar — Maneapp" },
      {
        name: "description",
        content:
          "Responda ao questionário para receber seu cronograma capilar personalizado.",
      },
    ],
  }),
  component: QuizPage,
});

type Option = { value: string; label: string };
type Question =
  | {
      id: string;
      bloco: string;
      tipo: "texto";
      pergunta: string;
      placeholder?: string;
      multiline?: boolean;
      obrigatorio?: boolean;
    }
  | {
      id: string;
      bloco: string;
      tipo: "unica";
      pergunta: string;
      opcoes: Option[];
    }
  | {
      id: string;
      bloco: string;
      tipo: "multipla";
      pergunta: string;
      opcoes: Option[];
      permiteNenhum?: boolean;
    };

const QUESTIONS: Question[] = [
  {
    id: "nome",
    bloco: "Identificação",
    tipo: "texto",
    pergunta: "Qual é o seu nome?",
    placeholder: "Seu primeiro nome",
    obrigatorio: true,
  },
  {
    id: "idade",
    bloco: "Identificação",
    tipo: "unica",
    pergunta: "Qual é a sua idade?",
    opcoes: [
      { value: "18-24", label: "18 a 24 anos" },
      { value: "25-34", label: "25 a 34 anos" },
      { value: "35-44", label: "35 a 44 anos" },
      { value: "45-54", label: "45 a 54 anos" },
      { value: "55+", label: "55 anos ou mais" },
    ],
  },
  {
    id: "formato",
    bloco: "Tipo de cabelo",
    tipo: "unica",
    pergunta: "Qual o formato natural do seu cabelo?",
    opcoes: [
      { value: "liso", label: "Liso" },
      { value: "ondulado", label: "Ondulado" },
      { value: "cacheado", label: "Cacheado" },
      { value: "crespo", label: "Crespo" },
    ],
  },
  {
    id: "espessura",
    bloco: "Tipo de cabelo",
    tipo: "unica",
    pergunta: "Qual a espessura dos seus fios?",
    opcoes: [
      { value: "finos", label: "Finos" },
      { value: "medios", label: "Médios" },
      { value: "grossos", label: "Grossos" },
      { value: "nao_sei", label: "Não sei dizer" },
    ],
  },
  {
    id: "comprimento",
    bloco: "Tipo de cabelo",
    tipo: "unica",
    pergunta: "Qual o comprimento hoje?",
    opcoes: [
      { value: "maquina", label: "Bem curto / máquina" },
      { value: "curto", label: "Curto" },
      { value: "medio", label: "Médio" },
      { value: "longo", label: "Longo" },
    ],
  },
  {
    id: "fim_do_dia",
    bloco: "O problema",
    tipo: "unica",
    pergunta: "Como o cabelo e couro ficam no fim do dia?",
    opcoes: [
      { value: "oleoso_raiz", label: "Oleoso na raiz" },
      { value: "normal", label: "Normal" },
      { value: "seco_pontas", label: "Ressecado nas pontas" },
      { value: "misto", label: "Oleoso na raiz e seco nas pontas" },
    ],
  },
  {
    id: "lavagem",
    bloco: "O problema",
    tipo: "unica",
    pergunta: "Com que frequência você lava o cabelo hoje?",
    opcoes: [
      { value: "todo_dia", label: "Todo dia" },
      { value: "dia_sim_dia_nao", label: "Dia sim, dia não" },
      { value: "2_3_semana", label: "2 a 3 vezes por semana" },
      { value: "1_ou_menos", label: "1 vez por semana ou menos" },
    ],
  },
  {
    id: "queda",
    bloco: "O problema",
    tipo: "unica",
    pergunta: "Você sente queda de cabelo?",
    opcoes: [
      { value: "nao", label: "Não percebo" },
      { value: "pouco", label: "Um pouco, me preocupa" },
      { value: "bastante", label: "Sim, bastante" },
      { value: "entradas", label: "Já tenho entradas ou afinamento" },
    ],
  },
  {
    id: "couro",
    bloco: "O problema",
    tipo: "unica",
    pergunta: "Como está o seu couro cabeludo?",
    opcoes: [
      { value: "normal", label: "Normal" },
      { value: "coca", label: "Coça" },
      { value: "caspa", label: "Descama ou tem caspa" },
      { value: "oleoso", label: "Muito oleoso" },
      { value: "sensivel", label: "Sensível ou vermelho" },
    ],
  },
  {
    id: "sinais",
    bloco: "O problema",
    tipo: "multipla",
    pergunta: "Quais sinais você nota no cabelo?",
    permiteNenhum: true,
    opcoes: [
      { value: "frizz", label: "Frizz" },
      { value: "pontas_ressecadas", label: "Pontas ressecadas" },
      { value: "sem_brilho", label: "Falta de brilho" },
      { value: "embaraca", label: "Embaraça fácil" },
      { value: "muito_volume", label: "Volume demais" },
      { value: "pouco_volume", label: "Volume de menos" },
      { value: "nenhum", label: "Nenhum desses" },
    ],
  },
  {
    id: "quimica",
    bloco: "Histórico",
    tipo: "unica",
    pergunta: "Você fez algum procedimento químico?",
    opcoes: [
      { value: "nunca", label: "Nunca" },
      { value: "progressiva", label: "Progressiva ou alisamento" },
      { value: "descoloracao", label: "Descoloração" },
      { value: "coloracao", label: "Coloração" },
      { value: "mais_de_um", label: "Mais de um" },
    ],
  },
  {
    id: "calor",
    bloco: "Histórico",
    tipo: "unica",
    pergunta: "Você usa secador, prancha ou outras fontes de calor?",
    opcoes: [
      { value: "nunca", label: "Nunca" },
      { value: "as_vezes", label: "Às vezes" },
      { value: "quase_todo_dia", label: "Quase todo dia" },
    ],
  },
  {
    id: "exposicao",
    bloco: "Histórico",
    tipo: "multipla",
    pergunta: "A que o seu cabelo é exposto no dia a dia?",
    permiteNenhum: true,
    opcoes: [
      { value: "sol", label: "Sol forte" },
      { value: "suor", label: "Suor intenso" },
      { value: "bone", label: "Boné ou capacete" },
      { value: "piscina_mar", label: "Piscina ou mar" },
      { value: "ar_condicionado", label: "Ar-condicionado" },
      { value: "nenhum", label: "Nenhum desses" },
    ],
  },
  {
    id: "usa_hoje",
    bloco: "Rotina",
    tipo: "multipla",
    pergunta: "O que você usa hoje no cabelo?",
    opcoes: [
      { value: "so_shampoo", label: "Só shampoo" },
      { value: "shampoo_cond", label: "Shampoo e condicionador" },
      { value: "2em1", label: "Shampoo 2 em 1" },
      { value: "pomada", label: "Pomada, cera ou gel" },
      { value: "leavein", label: "Leave-in ou creme" },
      { value: "oleo", label: "Óleo" },
      { value: "minoxidil", label: "Minoxidil" },
      { value: "sabonete", label: "Sabonete ou o que tiver" },
    ],
  },
  {
    id: "tempo",
    bloco: "Rotina",
    tipo: "unica",
    pergunta: "Quanto tempo por dia você topa dedicar?",
    opcoes: [
      { value: "minimo", label: "O mínimo, 1 a 2 minutos" },
      { value: "pouco", label: "Um pouco, 5 minutos" },
      { value: "necessario", label: "O necessário, 10 minutos ou mais" },
    ],
  },
  {
    id: "objetivo",
    bloco: "Objetivo",
    tipo: "unica",
    pergunta: "Qual é o seu principal objetivo?",
    opcoes: [
      { value: "oleosidade", label: "Controlar oleosidade" },
      { value: "queda", label: "Reduzir queda" },
      { value: "hidratar", label: "Hidratar e acabar com o ressecamento" },
      { value: "frizz", label: "Domar o frizz" },
      { value: "crescer", label: "Crescer mais forte" },
      { value: "saude_geral", label: "Saúde geral" },
    ],
  },
  {
    id: "extra",
    bloco: "Objetivo",
    tipo: "texto",
    pergunta: "Tem algo a mais que eu deva saber?",
    placeholder: "Alergias, sensibilidades, metas, qualquer detalhe.",
    multiline: true,
  },
];

type Respostas = Record<string, string | string[]>;

function QuizPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: "/quiz" });
  const fetchAnalise = useServerFn(getMinhaAnalise);
  const salvar = useServerFn(salvarRespostasQuiz);

  const voltandoDoPagamento = search.pagamento === "sucesso";

  const analiseQuery = useQuery({
    queryKey: ["minha-analise"],
    queryFn: () => fetchAnalise(),
    retry: false,
    // Voltou do Mercado Pago: enquanto o webhook não confirma pago, faz poll.
    refetchInterval: (q) => {
      const a = q.state.data?.analysis;
      if (!voltandoDoPagamento || a?.pago) return false;
      return 3000;
    },
  });

  const [permitido, setPermitido] = useState(false);

  // Gate: o quiz só abre com pagamento confirmado. Sem pago -> /pagamento.
  // Exceção: voltando do checkout (?pagamento=sucesso), espera o webhook
  // confirmar (poll acima) em vez de redirecionar.
  useEffect(() => {
    if (analiseQuery.isLoading) return;
    if (analiseQuery.isError) {
      navigate({ to: "/comecar" as never });
      return;
    }
    const a = analiseQuery.data?.analysis;
    if (!a) {
      navigate({ to: "/comecar" as never });
      return;
    }
    if (!a.pago) {
      if (voltandoDoPagamento) return; // aguardando confirmação do webhook
      navigate({ to: "/pagamento" });
      return;
    }
    setPermitido(true);
  }, [
    analiseQuery.isLoading,
    analiseQuery.isError,
    analiseQuery.data,
    voltandoDoPagamento,
    navigate,
  ]);

  const [step, setStep] = useState(0);
  const [respostas, setRespostas] = useState<Respostas>({});
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Carrega respostas já salvas (se o usuário retomar).
  useEffect(() => {
    const existentes = analiseQuery.data?.analysis?.respostas_quiz as
      | Respostas
      | null
      | undefined;
    if (existentes && typeof existentes === "object") {
      setRespostas((prev) =>
        Object.keys(prev).length === 0 ? existentes : prev,
      );
    }
  }, [analiseQuery.data]);

  const q = QUESTIONS[step];
  const total = QUESTIONS.length;
  const progresso = ((step + 1) / total) * 100;

  const valorAtual = respostas[q.id];

  const podeAvancar = useMemo(() => {
    if (q.tipo === "texto") {
      if (q.obrigatorio)
        return typeof valorAtual === "string" && valorAtual.trim().length > 0;
      return true;
    }
    if (q.tipo === "unica")
      return typeof valorAtual === "string" && valorAtual.length > 0;
    return Array.isArray(valorAtual) && valorAtual.length > 0;
  }, [q, valorAtual]);

  function setValor(v: string | string[]) {
    setRespostas((prev) => ({ ...prev, [q.id]: v }));
  }

  function toggleMultipla(value: string) {
    const atual = Array.isArray(valorAtual) ? valorAtual : [];
    const isNenhum =
      q.tipo === "multipla" && q.permiteNenhum && value === "nenhum";
    let novo: string[];
    if (atual.includes(value)) {
      novo = atual.filter((v) => v !== value);
    } else if (isNenhum) {
      novo = ["nenhum"];
    } else {
      novo = [...atual.filter((v) => v !== "nenhum"), value];
    }
    setValor(novo);
  }

  async function avancar() {
    if (!podeAvancar) return;
    if (step < total - 1) {
      setStep((s) => s + 1);
      return;
    }
    // Última pergunta -> salvar e seguir para upload de fotos
    const analysisId = analiseQuery.data?.analysis?.id;
    if (!analysisId) return;
    setSalvando(true);
    setErro(null);
    try {
      await salvar({ data: { analysisId, respostas } });
      // Próxima etapa: upload de fotos (tela criada em seguida).
      window.location.href = "/upload-fotos";
    } catch (e) {
      const msg =
        e instanceof Error
          ? e.message
          : "Não foi possível salvar suas respostas.";
      setErro(msg);
    } finally {
      setSalvando(false);
    }
  }

  function voltar() {
    if (step === 0) {
      navigate({ to: "/" });
      return;
    }
    setStep((s) => s - 1);
  }

  if (analiseQuery.isLoading || !permitido) {
    const aguardando = voltandoDoPagamento && !permitido;
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        {aguardando && (
          <p className="max-w-xs text-sm text-muted-foreground">
            Confirmando seu pagamento… pode levar alguns segundos. Não feche
            esta tela.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background">
      <header className="px-6 pt-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={voltar}
            className="flex items-center gap-1 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-primary"
            aria-label="Voltar"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </button>
          <span className="text-xs uppercase tracking-[0.22em] text-gold">
            {step + 1} / {total}
          </span>
        </div>
        <Progress value={progresso} className="mt-4 h-1 bg-secondary" />
        <p className="mt-4 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
          {q.bloco}
        </p>
      </header>

      <main className="flex flex-1 flex-col px-6 pb-32 pt-6">
        <h1 className="font-serif text-3xl leading-tight text-foreground">
          {q.pergunta}
        </h1>

        <div className="mt-8 flex-1">
          {q.tipo === "texto" &&
            (q.multiline ? (
              <Textarea
                value={typeof valorAtual === "string" ? valorAtual : ""}
                onChange={(e) => setValor(e.target.value.slice(0, 1000))}
                placeholder={q.placeholder}
                rows={5}
                className="resize-none border-border bg-card text-base"
              />
            ) : (
              <Input
                value={typeof valorAtual === "string" ? valorAtual : ""}
                onChange={(e) => setValor(e.target.value.slice(0, 120))}
                placeholder={q.placeholder}
                className="h-12 border-border bg-card text-base"
                autoFocus
              />
            ))}

          {q.tipo === "unica" && (
            <div className="flex flex-col gap-3">
              {q.opcoes.map((op) => {
                const selected = valorAtual === op.value;
                return (
                  <button
                    key={op.value}
                    type="button"
                    onClick={() => setValor(op.value)}
                    className={cn(
                      "w-full rounded-md border px-5 py-4 text-left text-base transition-colors",
                      selected
                        ? "border-primary bg-primary/5 text-primary"
                        : "border-border bg-card text-foreground hover:border-gold/60",
                    )}
                  >
                    {op.label}
                  </button>
                );
              })}
            </div>
          )}

          {q.tipo === "multipla" && (
            <div className="flex flex-col gap-3">
              <p className="text-xs text-muted-foreground">
                Selecione todas as que se aplicam.
              </p>
              {q.opcoes.map((op) => {
                const arr = Array.isArray(valorAtual) ? valorAtual : [];
                const selected = arr.includes(op.value);
                return (
                  <button
                    key={op.value}
                    type="button"
                    onClick={() => toggleMultipla(op.value)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-md border px-5 py-4 text-left text-base transition-colors",
                      selected
                        ? "border-primary bg-primary/5 text-primary"
                        : "border-border bg-card text-foreground hover:border-gold/60",
                    )}
                  >
                    <span>{op.label}</span>
                    <span
                      className={cn(
                        "ml-3 inline-flex h-5 w-5 items-center justify-center rounded-sm border",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border",
                      )}
                      aria-hidden
                    >
                      {selected ? "✓" : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {erro && (
          <p className="mt-4 text-sm text-destructive" role="alert">
            {erro}
          </p>
        )}
      </main>

      <footer className="fixed inset-x-0 bottom-0 mx-auto w-full max-w-md border-t border-border/70 bg-background/95 px-6 pb-[max(env(safe-area-inset-bottom),1rem)] pt-4 backdrop-blur">
        <Button
          type="button"
          onClick={avancar}
          disabled={!podeAvancar || salvando}
          className="h-12 w-full text-base"
        >
          {salvando ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Salvando...
            </>
          ) : step === total - 1 ? (
            <>
              Concluir e enviar fotos <ArrowRight className="h-4 w-4" />
            </>
          ) : (
            <>
              Avançar <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Button>
      </footer>
    </div>
  );
}
