import {
  createFileRoute,
  useNavigate,
  useSearch,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2, Lock } from "lucide-react";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import { getMinhaAnalise } from "@/lib/quiz.functions";
import { verificarAdmin } from "@/lib/admin.functions";

const searchSchema = z.object({
  // Vem de /redefinir-senha após o usuário trocar a senha com sucesso.
  redefinida: z.boolean().optional(),
});

export const Route = createFileRoute("/entrar")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Entrar — Maneapp" },
      {
        name: "description",
        content: "Acesse seu cronograma capilar com email e senha.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: EntrarPage,
});

function EntrarPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const search = useSearch({ from: "/entrar" });
  const fetchAnalise = useServerFn(getMinhaAnalise);
  const checarAdmin = useServerFn(verificarAdmin);

  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      const emailLimpo = email.trim().toLowerCase();
      const { error } = await supabase.auth.signInWithPassword({
        email: emailLimpo,
        password: senha,
      });
      if (error) throw error;

      queryClient.removeQueries({ queryKey: ["minha-analise"] });
      queryClient.removeQueries({ queryKey: ["meu-cronograma"] });

      // Admin vai direto para o painel; o mesmo /login serve os dois papéis.
      try {
        const { isAdmin } = await checarAdmin();
        if (isAdmin) {
          navigate({ to: "/admin" as never });
          return;
        }
      } catch {
        // Se a checagem falhar, segue o roteamento normal de cliente.
      }

      // Roteamento pós-login: leva o cliente para onde ele parou no funil.
      try {
        const { analysis } = await fetchAnalise();
        if (analysis && analysis.status !== "pronto") {
          if (!analysis.pago) {
            navigate({ to: "/pagamento" });
            return;
          }
          navigate({ to: "/quiz" });
          return;
        }
      } catch {
        // Se não der para checar a análise, cai no app mesmo.
      }
      navigate({ to: "/app" });
    } catch {
      setErro("Email ou senha incorretos. Confira ou recupere o acesso.");
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-background text-foreground flex items-start justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <Lock className="h-6 w-6 text-primary" />
        </div>

        <h1 className="font-serif text-3xl text-primary mb-2">Entrar</h1>
        <p className="text-sm text-muted-foreground mb-8">
          Acesse seu cronograma com email e senha.
        </p>

        <form onSubmit={entrar} className="space-y-4" noValidate>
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
            <label htmlFor="senha" className="block text-sm font-medium mb-1.5">
              Senha
            </label>
            <input
              id="senha"
              type="password"
              required
              maxLength={72}
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="w-full rounded-md border border-input bg-card px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          {search.redefinida && (
            <p className="text-sm text-primary bg-primary/10 border border-primary/20 rounded-md px-3 py-2">
              Senha redefinida com sucesso! Entre com sua nova senha.
            </p>
          )}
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
                Entrando…
              </>
            ) : (
              "Entrar"
            )}
          </button>

          <button
            type="button"
            onClick={() => navigate({ to: "/esqueci-senha" as never })}
            className="w-full text-sm text-muted-foreground hover:text-foreground py-2"
          >
            Esqueci minha senha
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Não tem conta?{" "}
          <button
            type="button"
            onClick={() => navigate({ to: "/comecar" as never })}
            className="font-medium text-primary hover:underline"
          >
            Criar conta
          </button>
        </p>
      </div>
    </main>
  );
}
