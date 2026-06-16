import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2, Mail } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/esqueci-senha")({
  head: () => ({
    meta: [
      { title: "Recuperar senha — Maneapp" },
      {
        name: "description",
        content: "Recupere o acesso à sua conta Maneapp.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: EsqueciSenhaPage,
});

function EsqueciSenhaPage() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      const emailLimpo = email.trim().toLowerCase();
      const redirectTo =
        typeof window !== "undefined"
          ? `${window.location.origin}/redefinir-senha`
          : undefined;
      const { error } = await supabase.auth.resetPasswordForEmail(emailLimpo, {
        redirectTo,
      });
      if (error) throw error;
      setEnviado(true);
    } catch {
      setErro("Não foi possível enviar o link agora. Tente novamente.");
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-background text-foreground flex items-start justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <Mail className="h-6 w-6 text-primary" />
        </div>

        <h1 className="font-serif text-3xl text-primary mb-2">
          Recuperar senha
        </h1>

        {!enviado ? (
          <>
            <p className="text-sm text-muted-foreground mb-8">
              Digite seu email e enviaremos um link para você criar uma nova
              senha.
            </p>
            <form onSubmit={enviar} className="space-y-4" noValidate>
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
                disabled={loading}
                className="w-full bg-primary text-primary-foreground font-medium py-3 rounded-md hover:opacity-90 transition disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Enviando…
                  </>
                ) : (
                  "Enviar link de recuperação"
                )}
              </button>
            </form>
          </>
        ) : (
          <p className="text-sm text-primary bg-primary/10 border border-primary/20 rounded-md px-4 py-3 mb-2">
            Enviamos um link para <strong>{email}</strong>. Verifique sua caixa
            de entrada (e o spam).
          </p>
        )}

        <p className="mt-6 text-center text-sm text-muted-foreground">
          <button
            type="button"
            onClick={() => navigate({ to: "/entrar" as never })}
            className="font-medium text-primary hover:underline"
          >
            Voltar para o login
          </button>
        </p>
      </div>
    </main>
  );
}
