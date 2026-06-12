import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { iniciarJornada } from "@/lib/jornada.functions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/comecar")({
  head: () => ({
    meta: [
      { title: "Começar — Maneapp" },
      {
        name: "description",
        content:
          "Comece seu diagnóstico capilar. Responda o quiz e veja seu cronograma.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ComecarPage,
});

function ComecarPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const iniciar = useServerFn(iniciarJornada);

  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      const { email: emailOk, password } = await iniciar({
        data: { nome, email, whatsapp },
      });
      // Loga o cliente para liberar o quiz e o upload (que exigem auth).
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
        err instanceof Error
          ? err.message
          : "Não foi possível começar agora. Tente de novo.";
      setErro(message);
      setLoading(false);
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

        <h1 className="font-serif text-3xl text-primary mb-2">
          Vamos montar seu cronograma
        </h1>
        <p className="text-sm text-muted-foreground mb-8">
          Comece agora: responda o diagnóstico e mande 1 foto. No fim, você vê o
          que preparamos pra você. Só paga se quiser desbloquear o cronograma
          completo.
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
            <label
              htmlFor="whatsapp"
              className="block text-sm font-medium mb-1.5"
            >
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
            disabled={loading}
            className="w-full bg-primary text-primary-foreground font-medium py-3 rounded-md hover:opacity-90 transition disabled:opacity-60"
          >
            {loading ? "Começando…" : "Começar meu diagnóstico"}
          </button>

          <p className="text-xs text-muted-foreground text-center pt-2">
            Sem cobrança agora. Você só paga R$ 19,90 no fim, se quiser o
            cronograma.
          </p>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Já tem cronograma?{" "}
          <button
            type="button"
            onClick={() => navigate({ to: "/entrar" as never })}
            className="font-medium text-primary hover:underline"
          >
            Entrar
          </button>
        </p>
      </div>
    </main>
  );
}
