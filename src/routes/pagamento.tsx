import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";

import { criarPagamento } from "@/lib/pagamentos.functions";
import { liberarAcessoTeste } from "@/lib/dev.functions";
import { supabase } from "@/integrations/supabase/client";

const searchSchema = z.object({
  status: z.enum(["falha"]).optional(),
});

export const Route = createFileRoute("/pagamento")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Pagamento — Maneapp" },
      {
        name: "description",
        content: "Garanta seu cronograma capilar personalizado por R$ 19,90.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PagamentoPage,
});

function PagamentoPage() {
  const search = useSearch({ from: "/pagamento" });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const criar = useServerFn(criarPagamento);
  const liberarTeste = useServerFn(liberarAcessoTeste);
  const [devLoading, setDevLoading] = useState(false);

  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(
    search.status === "falha"
      ? "O pagamento anterior não foi concluído. Tente novamente."
      : null,
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      const res = await criar({ data: { nome, email, whatsapp } });
      // Redireciona pro checkout do Mercado Pago.
      window.location.href = res.init_point;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Não foi possível iniciar o pagamento.";
      setErro(message);
      setLoading(false);
    }
  }

  async function handleDevBypass() {
    setErro(null);
    if (!nome || !email || !whatsapp) {
      setErro("Preencha nome, email e WhatsApp antes de liberar o acesso de teste.");
      return;
    }
    setDevLoading(true);
    try {
      const { email: emailOk, password } = await liberarTeste({
        data: { nome, email, whatsapp },
      });
      const { error } = await supabase.auth.signInWithPassword({
        email: emailOk,
        password,
      });
      if (error) throw error;
      await supabase.auth.getUser();
      queryClient.removeQueries({ queryKey: ["minha-analise"] });
      navigate({ to: "/quiz" });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Não foi possível liberar o acesso de teste.";
      setErro(message);
      setDevLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-background text-foreground flex items-start justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <button
          type="button"
          onClick={() => navigate({ to: "/" })}
          className="text-sm text-muted-foreground hover:text-foreground mb-6"
        >
          ← Voltar
        </button>

        <h1 className="font-serif text-3xl text-primary mb-2">Seu cronograma capilar</h1>
        <p className="text-sm text-muted-foreground mb-8">
          R$ 19,90 — pagamento único via Pix ou cartão. Você recebe o diagnóstico logo
          após a confirmação.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="nome" className="block text-sm font-medium mb-1.5">
              Nome completo
            </label>
            <input
              id="nome"
              type="text"
              required
              minLength={2}
              maxLength={120}
              autoComplete="name"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full rounded-md border border-input bg-card px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium mb-1.5">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              maxLength={255}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-input bg-card px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label htmlFor="whatsapp" className="block text-sm font-medium mb-1.5">
              WhatsApp
            </label>
            <input
              id="whatsapp"
              type="tel"
              required
              maxLength={20}
              autoComplete="tel"
              placeholder="(11) 99999-9999"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="w-full rounded-md border border-input bg-card px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          {erro && (
            <p className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
              {erro}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || devLoading}
            className="w-full bg-primary text-primary-foreground font-medium py-3 rounded-md hover:opacity-90 transition disabled:opacity-60"
          >
            {loading ? "Gerando pagamento…" : "Ir para o pagamento — R$ 19,90"}
          </button>

          <p className="text-xs text-muted-foreground text-center pt-2">
            Pagamento seguro processado pelo Mercado Pago.
          </p>

          {/* DEV ONLY — remover antes do lançamento */}
          <div className="pt-6 mt-4 border-t border-dashed border-muted-foreground/20">
            <button
              type="button"
              onClick={handleDevBypass}
              disabled={devLoading || loading}
              className="w-full text-xs text-muted-foreground/70 hover:text-foreground py-2 rounded-md border border-dashed border-muted-foreground/30 disabled:opacity-60"
            >
              {devLoading ? "Liberando…" : "🔧 Liberar acesso (teste)"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
