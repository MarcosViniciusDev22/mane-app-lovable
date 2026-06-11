import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { Loader2, AlertTriangle } from "lucide-react";
import { analisarCabelo } from "@/lib/analise.functions";
import { getFotos, limparFotos } from "@/lib/foto-store";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/processamento")({
  head: () => ({
    meta: [{ title: "Analisando seu cabelo — Maneapp" }],
  }),
  component: ProcessamentoPage,
});

const MENSAGENS = [
  "Analisando seu cabelo...",
  "Lendo as fotos com calma...",
  "Cruzando com suas respostas...",
  "Montando seu cronograma...",
  "Selecionando os produtos certos...",
  "Quase lá, dando o toque final...",
];

function ProcessamentoPage() {
  const navigate = useNavigate();
  const analisar = useServerFn(analisarCabelo);
  const [mensagemIdx, setMensagemIdx] = useState(0);
  const [erro, setErro] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const iniciouRef = useRef(false);

  // Rotaciona mensagens.
  useEffect(() => {
    const id = setInterval(() => {
      setMensagemIdx((i) => (i + 1) % MENSAGENS.length);
    }, 2500);
    return () => clearInterval(id);
  }, []);

  // Dispara a análise.
  useEffect(() => {
    if (iniciouRef.current) return;
    iniciouRef.current = true;

    const fotos = getFotos();
    if (!fotos) {
      navigate({ to: "/upload-fotos" });
      return;
    }

    // Timeout de segurança (90s) — só ativa o aviso, não cancela.
    const timeoutId = window.setTimeout(() => {
      setErro(
        "A análise está demorando mais que o esperado. Você pode tentar novamente em instantes.",
      );
    }, 90_000);

    analisar({
      data: {
        analysisId: fotos.analysisId,
        fotoTopo: fotos.topo,
        fotoRosto: fotos.rosto,
      },
    })
      .then(() => {
        window.clearTimeout(timeoutId);
        limparFotos();
        navigate({ to: "/app/cronograma" });
      })
      .catch((err) => {
        window.clearTimeout(timeoutId);
        console.error(err);
        setErro(
          "Não conseguimos finalizar sua análise agora. Pode tentar de novo — suas fotos seguem só na memória.",
        );
      });

    return () => window.clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tentativa]);

  function tentarNovamente() {
    setErro(null);
    iniciouRef.current = false;
    setTentativa((t) => t + 1);
  }

  function refazerFotos() {
    limparFotos();
    navigate({ to: "/upload-fotos" });
  }

  return (
    <div className="min-h-screen bg-[#F8F5EF] text-[#2a1a1a] flex items-center justify-center px-6">
      <div className="w-full max-w-md text-center">
        {!erro ? (
          <>
            {/* Animação */}
            <div className="relative mx-auto mb-8 h-24 w-24">
              <div className="absolute inset-0 rounded-full border-4 border-[#C9A84C]/30" />
              <div className="absolute inset-0 rounded-full border-4 border-[#8B1A1A] border-t-transparent animate-spin" />
              <div className="absolute inset-3 rounded-full bg-[#8B1A1A]/10 animate-pulse" />
            </div>

            <h1
              className="text-2xl leading-tight text-[#2a1a1a]"
              style={{ fontFamily: '"Cormorant Garamond", Georgia, serif', fontWeight: 600 }}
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
          </>
        ) : (
          <>
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[#8B1A1A]/10">
              <AlertTriangle className="h-8 w-8 text-[#8B1A1A]" />
            </div>
            <h1
              className="text-2xl leading-tight text-[#2a1a1a]"
              style={{ fontFamily: '"Cormorant Garamond", Georgia, serif', fontWeight: 600 }}
            >
              Algo travou no caminho
            </h1>
            <p className="mt-3 text-sm text-[#2a1a1a]/75">{erro}</p>

            <div className="mt-8 space-y-3">
              <Button
                onClick={tentarNovamente}
                className="h-12 w-full bg-[#8B1A1A] text-[#F8F5EF] hover:bg-[#6f1414]"
              >
                Tentar novamente
              </Button>
              <Button
                variant="ghost"
                onClick={refazerFotos}
                className="h-11 w-full text-[#8B1A1A] hover:bg-[#8B1A1A]/10"
              >
                Refazer as fotos
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
