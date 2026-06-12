import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2, Mail } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/entrar")({
  head: () => ({
    meta: [
      { title: "Entrar — Maneapp" },
      {
        name: "description",
        content:
          "Acesse seu cronograma capilar. Login por código enviado ao seu email.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: EntrarPage,
});

type Etapa = "email" | "codigo";

function EntrarPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [etapa, setEtapa] = useState<Etapa>("email");
  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviarCodigo(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      const emailLimpo = email.trim().toLowerCase();
      // shouldCreateUser: false → só clientes já existentes recebem código.
      const { error } = await supabase.auth.signInWithOtp({
        email: emailLimpo,
        options: { shouldCreateUser: false },
      });
      if (error) throw error;
      setEmail(emailLimpo);
      setEtapa("codigo");
    } catch {
      setErro(
        "Não encontramos esse email ou não foi possível enviar o código. Confira o email — ou faça seu diagnóstico primeiro.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function verificarCodigo(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: codigo.trim(),
        type: "email",
      });
      if (error) throw error;
      await supabase.auth.getUser();
      queryClient.removeQueries({ queryKey: ["minha-analise"] });
      queryClient.removeQueries({ queryKey: ["meu-cronograma"] });
      navigate({ to: "/app" });
    } catch {
      setErro("Código inválido ou expirado. Confira ou peça um novo.");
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

        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <Mail className="h-6 w-6 text-primary" />
        </div>

        <h1 className="font-serif text-3xl text-primary mb-2">Entrar</h1>

        {etapa === "email" ? (
          <>
            <p className="text-sm text-muted-foreground mb-8">
              Digite o email que você usou. Enviamos um código de 6 dígitos pra
              você acessar seu cronograma.
            </p>
            <form onSubmit={enviarCodigo} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium mb-1.5"
                >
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

              {erro && (
                <p className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
                  {erro}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-primary text-primary-foreground font-medium py-3 rounded-md hover:opacity-90 transition disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Enviando…
                  </>
                ) : (
                  "Enviar código"
                )}
              </button>
            </form>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground mb-8">
              Enviamos um código de 6 dígitos para <strong>{email}</strong>.
              Digite abaixo.
            </p>
            <form onSubmit={verificarCodigo} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="codigo"
                  className="block text-sm font-medium mb-1.5"
                >
                  Código
                </label>
                <input
                  id="codigo"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  maxLength={6}
                  value={codigo}
                  onChange={(e) =>
                    setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="000000"
                  className="w-full rounded-md border border-input bg-card px-3 py-2.5 text-center text-2xl tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-primary"
                  autoFocus
                />
              </div>

              {erro && (
                <p className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
                  {erro}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || codigo.length < 6}
                className="w-full bg-primary text-primary-foreground font-medium py-3 rounded-md hover:opacity-90 transition disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Entrando…
                  </>
                ) : (
                  "Entrar"
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setEtapa("email");
                  setCodigo("");
                  setErro(null);
                }}
                className="w-full text-sm text-muted-foreground hover:text-foreground py-2"
              >
                Usar outro email
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
