import {
  createFileRoute,
  useNavigate,
  useSearch,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Check, Loader2, Lock } from "lucide-react";
import { z } from "zod";

import { criarPagamento, liberarPagamentoDev } from "@/lib/pagamentos.functions";
import { getMinhaAnalise } from "@/lib/quiz.functions";
import { Button } from "@/components/ui/button";

const searchSchema = z.object({
  status: z.enum(["falha"]).optional(),
});

export const Route = createFileRoute("/pagamento")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Desbloqueie seu cronograma — Maneapp" },
      {
        name: "description",
        content:
          "Seu diagnóstico está pronto. Desbloqueie o cronograma completo por R$ 19,90.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PagamentoPage,
});

const ENTREGAVEIS = [
  "Diagnóstico do seu cabelo a partir das suas respostas e da foto",
  "Sua semana montada: o que fazer em cada dia",
  "Como aplicar cada produto do jeito certo",
  "Produtos recomendados pro seu caso (premium e em conta)",
];

function PagamentoPage() {
  const search = useSearch({ from: "/pagamento" });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const criar = useServerFn(criarPagamento);
  const liberarDev = useServerFn(liberarPagamentoDev);

  const analiseQuery = useQuery({
    queryKey: ["minha-analise"],
    queryFn: () => getMinhaAnalise(),
  });

  const [permitido, setPermitido] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(
    search.status === "falha"
      ? "O pagamento anterior não foi concluído. Tente novamente."
      : null,
  );

  // Gate: precisa estar logado. O pagamento é o 1º passo (antes do quiz).
  // Se já pagou, segue direto para o questionário.
  useEffect(() => {
    if (analiseQuery.isLoading) return;
    const a = analiseQuery.data?.analysis;
    if (!a) {
      navigate({ to: "/comecar" as never });
      return;
    }
    if (a.pago) {
      navigate({ to: "/quiz" });
      return;
    }
    setPermitido(true);
  }, [analiseQuery.isLoading, analiseQuery.data, navigate]);

  async function pagar() {
    setErro(null);
    setLoading(true);
    try {
      const res = await criar();
      window.location.href = res.init_point;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Não foi possível iniciar o pagamento.";
      setErro(message);
      setLoading(false);
    }
  }

  // SOMENTE DEV: pula o Mercado Pago e segue direto para o quiz.
  async function pularDev() {
    setErro(null);
    setLoading(true);
    try {
      await liberarDev();
      await queryClient.invalidateQueries({ queryKey: ["minha-analise"] });
      navigate({ to: "/quiz" });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Não foi possível liberar.";
      setErro(message);
      setLoading(false);
    }
  }

  if (analiseQuery.isLoading || !permitido) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-background text-foreground flex items-start justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-2 text-sm text-primary">
          <Lock className="h-4 w-4" />
          Acesso completo
        </div>

        <h1 className="font-serif text-3xl text-primary mb-2">
          Seu cronograma capilar personalizado
        </h1>
        <p className="text-sm text-muted-foreground mb-6">
          Com o pagamento único você libera o diagnóstico, responde o
          questionário, manda 1 foto e recebe seu cronograma na hora.
        </p>

        <div className="rounded-xl border border-border bg-card p-5 mb-6">
          <ul className="space-y-3">
            {ENTREGAVEIS.map((item) => (
              <li key={item} className="flex gap-2.5 text-sm">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mb-6 flex items-end justify-center gap-1">
          <span className="text-sm text-muted-foreground self-center">R$</span>
          <span className="font-serif text-5xl text-primary leading-none">
            19,90
          </span>
          <span className="text-xs text-muted-foreground mb-1">uma vez só</span>
        </div>

        {erro && (
          <p className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2 mb-4">
            {erro}
          </p>
        )}

        <button
          type="button"
          onClick={pagar}
          disabled={loading}
          className="w-full bg-primary text-primary-foreground font-medium py-3 rounded-md hover:opacity-90 transition disabled:opacity-60 flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Gerando pagamento…
            </>
          ) : (
            <>
              <Lock className="h-4 w-4" />
              Pagar e começar — R$ 19,90
            </>
          )}
        </button>

        <p className="text-xs text-muted-foreground text-center pt-3">
          Pagamento seguro via Pix ou cartão, processado pelo Mercado Pago.
        </p>

        {import.meta.env.DEV && (
          <button
            type="button"
            onClick={pularDev}
            disabled={loading}
            className="mt-4 w-full rounded-md border border-dashed border-amber-500/60 bg-amber-500/5 py-2.5 text-xs font-medium text-amber-600 hover:bg-amber-500/10 transition disabled:opacity-60"
          >
            🔧 Liberar pagamento (dev) — pular para o quiz
          </button>
        )}
      </div>
    </main>
  );
}
