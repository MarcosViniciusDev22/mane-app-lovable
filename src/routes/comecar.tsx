import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { iniciarJornada, garantirNovaJornada } from "@/lib/jornada.functions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/comecar")({
  head: () => ({
    meta: [
      { title: "Criar conta — Maneapp" },
      {
        name: "description",
        content:
          "Crie sua conta para começar seu diagnóstico capilar e montar seu cronograma.",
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
  const novaJornada = useServerFn(garantirNovaJornada);

  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    if (senha.length < 8) {
      setErro("A senha precisa ter ao menos 8 caracteres.");
      return;
    }
    if (senha !== confirmar) {
      setErro("As senhas não conferem.");
      return;
    }

    setLoading(true);
    try {
      const emailLimpo = email.trim().toLowerCase();
      // 1) Cria a conta (ou identifica que já existe) no servidor.
      await iniciar({ data: { email: emailLimpo, password: senha } });

      // 2) Loga com a senha digitada.
      const { error } = await supabase.auth.signInWithPassword({
        email: emailLimpo,
        password: senha,
      });
      if (error) {
        setErro(
          "Esse email já tem conta. Entre com sua senha ou recupere o acesso.",
        );
        setLoading(false);
        return;
      }

      // 3) Garante a jornada (limpa cronograma anterior + cria análise).
      await novaJornada();
      queryClient.removeQueries({ queryKey: ["minha-analise"] });
      queryClient.removeQueries({ queryKey: ["meu-cronograma"] });
      navigate({ to: "/pagamento" });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Não foi possível criar sua conta agora. Tente de novo.";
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
          Crie sua conta
        </h1>
        <p className="text-sm text-muted-foreground mb-8">
          Comece com email e senha. Em seguida você libera o acesso, responde o
          diagnóstico e manda 1 foto — e recebe seu cronograma capilar
          personalizado.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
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
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="w-full rounded-md border border-input bg-card px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label
              htmlFor="confirmar"
              className="block text-sm font-medium mb-1.5"
            >
              Confirmar senha
            </label>
            <input
              id="confirmar"
              type="password"
              required
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              value={confirmar}
              onChange={(e) => setConfirmar(e.target.value)}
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
            {loading ? "Criando conta…" : "Criar conta"}
          </button>

          <p className="text-xs text-muted-foreground text-center pt-2">
            Pagamento único de R$ 29,90, via Pix ou cartão. Acesso na hora.
          </p>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Já tem conta?{" "}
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
