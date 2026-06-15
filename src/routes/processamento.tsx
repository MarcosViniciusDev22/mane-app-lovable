import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { getMinhaAnalise } from "@/lib/quiz.functions";
import { garantirCronograma } from "@/lib/analise.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/processamento")({
  head: () => ({
    meta: [{ title: "Preparando seu cronograma — Maneapp" }],
  }),
  component: ProcessamentoPage,
});

const MENSAGENS = [
  "Confirmando seu pagamento...",
  "Analisando seu cabelo...",
  "Lendo a foto com calma...",
  "Cruzando com suas respostas...",
  "Montando seu cronograma...",
  "Selecionando os produtos certos...",
  "Quase lá, dando o toque final...",
];

function ProcessamentoPage() {
  const navigate = useNavigate();
  const garantir = useServerFn(garantirCronograma);
  const [mensagemIdx, setMensagemIdx] = useState(0);
  const [demorando, setDemorando] = useState(false);
  const emVooRef = useRef(false);
  const tentativasRef = useRef(0);

  // Poll do status da análise até ficar "pronto".
  const analiseQuery = useQuery({
    queryKey: ["minha-analise"],
    queryFn: () => getMinhaAnalise(),
    refetchInterval: (q) => {
      const status = q.state.data?.analysis?.status;
      return status === "pronto" ? false : 3000;
    },
  });

  const analise = analiseQuery.data?.analysis;

  // Mantém a análise atual acessível dentro do intervalo de recuperação.
  const analiseRef = useRef(analise);
  useEffect(() => {
    analiseRef.current = analise;
  }, [analise]);

  // Rotaciona mensagens.
  useEffect(() => {
    const id = setInterval(() => {
      setMensagemIdx((i) => (i + 1) % MENSAGENS.length);
    }, 2500);
    return () => clearInterval(id);
  }, []);

  // Aviso tranquilizador se passar de 45s (sem erro duro — a entrega é garantida).
  useEffect(() => {
    const id = window.setTimeout(() => setDemorando(true), 45_000);
    return () => window.clearTimeout(id);
  }, []);

  // Quando pronto → vai para o cronograma.
  useEffect(() => {
    if (analise?.status === "pronto") {
      navigate({ to: "/app/cronograma" });
    }
  }, [analise?.status, navigate]);

  // Rede de segurança (laço de recuperação): enquanto estiver pago e ainda não
  // pronto, re-dispara a geração a cada 10s (caso a geração do webhook tenha
  // morrido). Guarda contra concorrência (emVoo) e tem teto de tentativas.
  // Nunca dispara antes de pago. Cada chamada é um serverFn com orçamento próprio.
  useEffect(() => {
    const MAX_TENTATIVAS = 5;
    async function tentar() {
      const a = analiseRef.current;
      if (!a || !a.pago || a.status === "pronto") return;
      if (emVooRef.current || tentativasRef.current >= MAX_TENTATIVAS) return;
      emVooRef.current = true;
      tentativasRef.current += 1;
      try {
        await garantir({ data: { analysisId: a.id } });
        await analiseQuery.refetch();
      } catch (err) {
        // Não mostra erro ao cliente: o webhook/próxima tentativa ainda podem concluir.
        console.error("[processamento] garantirCronograma falhou", err);
      } finally {
        emVooRef.current = false;
      }
    }
    // Primeira tentativa logo, depois a cada 10s.
    const kick = window.setTimeout(tentar, 1500);
    const id = window.setInterval(tentar, 10_000);
    return () => {
      window.clearTimeout(kick);
      window.clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen bg-[#F8F5EF] text-[#2a1a1a] flex items-center justify-center px-6">
      <div className="w-full max-w-md text-center">
        {/* Animação */}
        <div className="relative mx-auto mb-8 h-24 w-24">
          <div className="absolute inset-0 rounded-full border-4 border-[#C9A84C]/30" />
          <div className="absolute inset-0 rounded-full border-4 border-[#8B1A1A] border-t-transparent animate-spin" />
          <div className="absolute inset-3 rounded-full bg-[#8B1A1A]/10 animate-pulse" />
        </div>

        <h1
          className="text-2xl leading-tight text-[#2a1a1a]"
          style={{
            fontFamily: '"Cormorant Garamond", Georgia, serif',
            fontWeight: 600,
          }}
        >
          {MENSAGENS[mensagemIdx]}
        </h1>
        <p className="mt-3 text-sm text-[#2a1a1a]/70">
          Isso pode levar até um minuto. Não feche essa tela.
        </p>

        <div className="mt-8 flex items-center justify-center gap-2 text-xs uppercase tracking-widest text-[#8B1A1A]/70">
          <Loader2 className="h-3 w-3 animate-spin" />
          Em andamento
        </div>

        {demorando && (
          <div className="mt-10 rounded-xl border border-[#C9A84C]/40 bg-white p-4 text-sm text-[#2a1a1a]/80">
            <p>
              Está levando um pouco mais que o normal — pode deixar, seu
              cronograma está sendo preparado e ficará salvo na sua conta. Você
              pode esperar aqui ou ver depois.
            </p>
            <Button
              variant="ghost"
              onClick={() => navigate({ to: "/app/cronograma" })}
              className="mt-3 h-10 w-full text-[#8B1A1A] hover:bg-[#8B1A1A]/10"
            >
              Ver na minha conta
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
