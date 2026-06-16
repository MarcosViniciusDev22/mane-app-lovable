import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Loader2, KeyRound } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/redefinir-senha")({
  head: () => ({
    meta: [
      { title: "Redefinir senha — Maneapp" },
      {
        name: "description",
        content: "Defina uma nova senha para acessar seu cronograma.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RedefinirSenhaPage,
});

function RedefinirSenhaPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // O link do email cria uma sessão de recuperação. Liberamos o form quando há
  // sessão — tratando os dois formatos de link: hash (#access_token, fluxo
  // implícito) e ?code= (fluxo PKCE, exige trocar o código por sessão).
  const [pronto, setPronto] = useState(false);
  const [erroLink, setErroLink] = useState(false);
  const [senha, setSenha] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    const liberar = () => {
      if (ativo) setPronto(true);
    };

    const url = new URL(window.location.href);
    // Supabase pode mandar o erro na query (ex.: link expirado).
    if (url.searchParams.get("error_description") || url.searchParams.get("error")) {
      setErroLink(true);
      return;
    }

    // getSession aguarda a inicialização do client (que já processa o hash
    // implícito e faz o auto-exchange do ?code no modo PKCE). Só se ainda não
    // houver sessão E sobrar um ?code na URL é que trocamos manualmente — assim
    // não conflita com o auto-exchange.
    supabase.auth.getSession().then(async ({ data }) => {
      if (!ativo) return;
      if (data.session) {
        liberar();
        return;
      }
      const code = url.searchParams.get("code");
      if (!code) return;
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!ativo) return;
      if (error) setErroLink(true);
      else liberar();
    });

    const { data: sub } = supabase.auth.onAuthStateChange((evento, session) => {
      if (evento === "PASSWORD_RECOVERY" || session) liberar();
    });

    // Fallback: nunca trava no spinner. Sem sessão em alguns segundos -> erro.
    const timeout = setTimeout(() => {
      setPronto((jaPronto) => {
        if (!jaPronto && ativo) setErroLink(true);
        return jaPronto;
      });
    }, 6000);

    return () => {
      ativo = false;
      clearTimeout(timeout);
      sub.subscription.unsubscribe();
    };
  }, []);

  async function salvar(e: React.FormEvent) {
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
      const { error } = await supabase.auth.updateUser({ password: senha });
      if (error) {
        const msg = error.message?.toLowerCase() ?? "";
        if (msg.includes("different from the old")) {
          setErro("A nova senha precisa ser diferente da senha atual.");
        } else if (msg.includes("should be at least") || msg.includes("weak")) {
          setErro(
            "Senha muito fraca. Use uma senha mais forte (mín. 8 caracteres).",
          );
        } else {
          // Mostra o motivo real do Supabase para não esconder a causa.
          setErro(error.message || "Não foi possível redefinir a senha.");
        }
        setLoading(false);
        return;
      }
      queryClient.removeQueries({ queryKey: ["minha-analise"] });
      queryClient.removeQueries({ queryKey: ["meu-cronograma"] });
      // Encerra a sessão de recuperação para o usuário entrar com a senha nova.
      await supabase.auth.signOut();
      navigate({ to: "/entrar", search: { redefinida: true } });
    } catch (e) {
      setErro(
        e instanceof Error
          ? `Não foi possível redefinir: ${e.message}`
          : "Não foi possível redefinir a senha. Tente novamente ou peça um novo link.",
      );
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-background text-foreground flex items-start justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <KeyRound className="h-6 w-6 text-primary" />
        </div>

        <h1 className="font-serif text-3xl text-primary mb-2">Nova senha</h1>
        <p className="text-sm text-muted-foreground mb-8">
          Defina a senha que você usará para entrar no Maneapp.
        </p>

        {erroLink ? (
          <div className="space-y-4">
            <p className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
              Não foi possível validar este link. Ele pode ter expirado ou sido
              aberto em outro navegador. Peça um novo link de recuperação.
            </p>
            <button
              type="button"
              onClick={() => navigate({ to: "/esqueci-senha" as never })}
              className="w-full bg-primary text-primary-foreground font-medium py-3 rounded-md hover:opacity-90 transition"
            >
              Pedir novo link
            </button>
          </div>
        ) : !pronto ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Validando o link de recuperação…
          </div>
        ) : (
          <form onSubmit={salvar} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="senha"
                className="block text-sm font-medium mb-1.5"
              >
                Nova senha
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
                autoFocus
              />
            </div>

            <div>
              <label
                htmlFor="confirmar"
                className="block text-sm font-medium mb-1.5"
              >
                Confirmar nova senha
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
              className="w-full bg-primary text-primary-foreground font-medium py-3 rounded-md hover:opacity-90 transition disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Salvando…
                </>
              ) : (
                "Salvar nova senha"
              )}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
