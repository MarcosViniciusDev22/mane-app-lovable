import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { Loader2, AlertTriangle } from "lucide-react";
import { analisarCabelo } from "@/lib/analise.functions";
import { getFoto, limparFoto } from "@/lib/foto-store";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/processamento")({
  head: () => ({
    meta: [{ title: "Analisando seu cabelo — Maneapp" }],
  }),
  component: ProcessamentoPage,
});

const MENSAGENS = [
  "Analisando seu cabelo...",
  "Lendo a foto com calma...",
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

  // Dispara a análise (a foto está na memória, vinda da tela de upload).
  useEffect(() => {
    if (iniciouRef.current) return;
    iniciouRef.current = true;

    const foto = getFoto();
    if (!foto) {
      navigate({ to: "/upload-fotos" });
      return;
    }

    analisar({ data: { analysisId: foto.analysisId, fotoTopo: foto.topo } })
      .then(() => {
        limparFoto();
        navigate({ to: "/app/cronograma" });
      })
      .catch((err) => {
        console.error(err);
        setErro(
          "Não conseguimos finalizar sua análise agora. Pode tentar de novo — sua foto segue só na memória.",
        );
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tentativa]);

  function tentarNovamente() {
    setErro(null);
    iniciouRef.current = false;
    setTentativa((t) => t + 1);
  }

  function refazerFoto() {
    limparFoto();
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
          </>
        ) : (
          <>
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[#8B1A1A]/10">
              <AlertTriangle className="h-8 w-8 text-[#8B1A1A]" />
            </div>
            <h1
              className="text-2xl leading-tight text-[#2a1a1a]"
              style={{
                fontFamily: '"Cormorant Garamond", Georgia, serif',
                fontWeight: 600,
              }}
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
                onClick={refazerFoto}
                className="h-11 w-full text-[#8B1A1A] hover:bg-[#8B1A1A]/10"
              >
                Refazer a foto
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
