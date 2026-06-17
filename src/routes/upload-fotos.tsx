import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Camera, Check, Loader2, ShieldCheck } from "lucide-react";
import { getMinhaAnalise } from "@/lib/quiz.functions";
import { processarImagem, setFoto } from "@/lib/foto-store";
import { Button } from "@/components/ui/button";
import { ImagemQuiz } from "@/components/imagem-quiz";
import { tocarConclusao } from "@/lib/sounds";

export const Route = createFileRoute("/upload-fotos")({
  head: () => ({
    meta: [
      { title: "Envie sua foto — Maneapp" },
      {
        name: "description",
        content: "Envie 1 foto do topo da cabeça para a sua análise capilar.",
      },
    ],
  }),
  component: UploadFotosPage,
});

const ORIENTACOES = [
  "Fique em local bem iluminado, de preferência luz natural.",
  "Cabelo seco e do jeito que está normalmente.",
  "Limpe a lente da câmera antes de tirar.",
];

function UploadFotosPage() {
  const navigate = useNavigate();
  const analiseQuery = useQuery({
    queryKey: ["minha-analise"],
    queryFn: () => getMinhaAnalise(),
  });

  const [permitido, setPermitido] = useState(false);
  const [imagem, setImagem] = useState<string | null>(null);
  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Gate: precisa estar pago E com quiz concluído.
  useEffect(() => {
    if (analiseQuery.isLoading) return;
    const a = analiseQuery.data?.analysis;
    if (!a || !a.pago) {
      navigate({ to: "/pagamento" });
      return;
    }
    if (!a.respostas_quiz) {
      navigate({ to: "/quiz" });
      return;
    }
    setPermitido(true);
  }, [analiseQuery.isLoading, analiseQuery.data, navigate]);

  async function aoSelecionarArquivo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErro(null);
    setProcessando(true);
    try {
      const dataUrl = await processarImagem(file);
      setImagem(dataUrl);
    } catch (err) {
      console.error(err);
      setErro("Não consegui processar essa imagem. Tente outra foto.");
    } finally {
      setProcessando(false);
    }
  }

  function refazer() {
    setImagem(null);
  }

  function continuar() {
    const a = analiseQuery.data?.analysis;
    if (!a || !imagem) return;
    tocarConclusao();
    // Guarda a foto só na memória; vai direto para a IA na tela seguinte.
    setFoto({ analysisId: a.id, topo: imagem, criadoEm: Date.now() });
    navigate({ to: "/processamento" });
  }

  if (analiseQuery.isLoading || !permitido) {
    return (
      <div className="min-h-screen bg-[#F8F5EF] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#8B1A1A]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F5EF] text-[#2a1a1a]">
      <div className="mx-auto w-full max-w-md px-5 pt-6 pb-10">
        {/* Progresso (etapa única) */}
        <div className="mb-6 flex items-center gap-2">
          <div className="h-1.5 flex-1 rounded-full bg-[#8B1A1A]" />
        </div>

        <p className="text-xs uppercase tracking-[0.2em] text-[#8B1A1A]/70 font-medium">
          Última etapa
        </p>
        <h1
          className="mt-2 text-2xl leading-tight text-[#2a1a1a]"
          style={{
            fontFamily: '"Cormorant Garamond", Georgia, serif',
            fontWeight: 600,
          }}
        >
          Foto do topo da cabeça
        </h1>
        <p className="mt-2 text-sm text-[#2a1a1a]/70">
          Só 1 foto: o topo da cabeça visto de cima. É o que precisamos para ler
          densidade, oleosidade do couro e a estrutura dos seus fios.
        </p>

        {/* Orientações */}
        <div className="mt-5 rounded-xl border border-[#C9A84C]/40 bg-[#C9A84C]/10 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#8B1A1A]">
            Antes de tirar
          </p>
          <ul className="mt-2 space-y-1.5 text-sm text-[#2a1a1a]/85">
            {ORIENTACOES.map((o) => (
              <li key={o} className="flex gap-2">
                <span className="text-[#C9A84C]">•</span>
                <span>{o}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Exemplo de como tirar a foto */}
        <div className="mt-6">
          <ImagemQuiz
            src="/quiz-img/exemplo-foto.jpg"
            alt="Exemplo de foto do topo da cabeça"
            className="h-[180px] w-full"
          />
          <p className="mt-2 text-center text-xs text-[#2a1a1a]/60">
            Exemplo: câmera apontada diretamente para o topo da cabeça, em luz
            natural
          </p>
        </div>

        {/* Pré-visualização ou área de upload */}
        <div className="mt-6">
          {imagem ? (
            <div className="overflow-hidden rounded-2xl border border-[#8B1A1A]/15 bg-white">
              <img
                src={imagem}
                alt="Topo da cabeça"
                className="block w-full object-cover"
              />
              <div className="flex items-center justify-between gap-3 p-3">
                <div className="flex items-center gap-2 text-sm text-[#1f6b3a]">
                  <Check className="h-4 w-4" />
                  Foto pronta
                </div>
                <Button
                  variant="ghost"
                  onClick={refazer}
                  className="text-[#8B1A1A] hover:bg-[#8B1A1A]/10"
                >
                  Refazer
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={processando}
              className="flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[#8B1A1A]/30 bg-white py-12 text-[#8B1A1A] transition hover:border-[#8B1A1A]/60 disabled:opacity-60"
            >
              {processando ? (
                <Loader2 className="h-8 w-8 animate-spin" />
              ) : (
                <>
                  <Camera className="h-8 w-8" />
                  <span className="text-sm font-medium">
                    Toque para enviar a foto
                  </span>
                  <span className="text-xs text-[#2a1a1a]/60">
                    Câmera ou galeria
                  </span>
                </>
              )}
            </button>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={aoSelecionarArquivo}
          />
        </div>

        {erro && <p className="mt-3 text-sm text-[#8B1A1A]">{erro}</p>}

        {/* Aviso de privacidade — foto só na memória, nunca armazenada. */}
        <div className="mt-6 flex items-start gap-2 rounded-lg bg-[#8B1A1A]/5 p-3 text-xs text-[#2a1a1a]/75">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#8B1A1A]" />
          <span>
            Sua foto é usada apenas para a análise e não é armazenada em nenhum
            momento.
          </span>
        </div>

        {/* Ação */}
        <div className="mt-8">
          <Button
            onClick={continuar}
            disabled={!imagem}
            className="h-12 w-full bg-[#8B1A1A] text-[#F8F5EF] hover:bg-[#6f1414]"
          >
            Gerar meu cronograma
          </Button>
        </div>
      </div>
    </div>
  );
}
