import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Camera, Check, Loader2, ShieldCheck, Upload } from "lucide-react";
import { getMinhaAnalise } from "@/lib/quiz.functions";
import { processarImagem, setFotos } from "@/lib/foto-store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/upload-fotos")({
  head: () => ({
    meta: [
      { title: "Envie suas fotos — Maneapp" },
      { name: "description", content: "Envie 2 fotos para receber sua análise capilar personalizada." },
    ],
  }),
  component: UploadFotosPage,
});

type FotoKey = "topo" | "rosto";

const PASSOS: Array<{
  key: FotoKey;
  titulo: string;
  descricao: string;
}> = [
  {
    key: "topo",
    titulo: "Foto do topo da cabeça",
    descricao: "Vista de cima, mostrando toda a parte de cima do couro cabeludo.",
  },
  {
    key: "rosto",
    titulo: "Foto do rosto de frente",
    descricao: "De frente, mostrando bem a linha do cabelo na testa.",
  },
];

const ORIENTACOES = [
  "Limpe a lente da câmera.",
  "Fique em local bem iluminado, de preferência luz natural.",
  "Cabelo seco e do jeito que está normalmente.",
];

function UploadFotosPage() {
  const navigate = useNavigate();
  const analiseQuery = useQuery({
    queryKey: ["minha-analise"],
    queryFn: () => getMinhaAnalise(),
  });

  const [permitido, setPermitido] = useState(false);
  const [indice, setIndice] = useState(0);
  const [imagens, setImagens] = useState<Partial<Record<FotoKey, string>>>({});
  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Gate: precisa estar pago E com quiz concluído.
  useEffect(() => {
    if (analiseQuery.isLoading) return;
    const a = analiseQuery.data?.analysis;
    if (!a) {
      navigate({ to: "/pagamento" });
      return;
    }
    if (!a.pago) {
      navigate({ to: "/pagamento" });
      return;
    }
    if (!a.respostas_quiz) {
      navigate({ to: "/quiz" });
      return;
    }
    setPermitido(true);
  }, [analiseQuery.isLoading, analiseQuery.data, navigate]);

  const passo = PASSOS[indice];
  const concluidas = (Object.keys(imagens) as FotoKey[]).filter((k) => imagens[k]).length;
  const todasProntas = concluidas === PASSOS.length;

  async function aoSelecionarArquivo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErro(null);
    setProcessando(true);
    try {
      const dataUrl = await processarImagem(file);
      setImagens((prev) => ({ ...prev, [passo.key]: dataUrl }));
    } catch (err) {
      console.error(err);
      setErro("Não consegui processar essa imagem. Tente outra foto.");
    } finally {
      setProcessando(false);
    }
  }

  function avancar() {
    if (indice < PASSOS.length - 1) {
      setIndice(indice + 1);
    }
  }

  function refazer() {
    setImagens((prev) => {
      const novo = { ...prev };
      delete novo[passo.key];
      return novo;
    });
  }

  function gerarCronograma() {
    const a = analiseQuery.data?.analysis;
    if (!a || !imagens.topo || !imagens.rosto) return;
    setFotos({
      analysisId: a.id,
      topo: imagens.topo,
      rosto: imagens.rosto,
      criadoEm: Date.now(),
    });
    navigate({ to: "/processamento" as never });
  }

  if (analiseQuery.isLoading || !permitido) {
    return (
      <div className="min-h-screen bg-[#F8F5EF] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#8B1A1A]" />
      </div>
    );
  }

  const imagemAtual = imagens[passo.key];

  return (
    <div className="min-h-screen bg-[#F8F5EF] text-[#2a1a1a]">
      <div className="mx-auto w-full max-w-md px-5 pt-6 pb-10">
        {/* Progresso */}
        <div className="mb-6 flex items-center gap-2">
          {PASSOS.map((_, i) => (
            <div
              key={i}
              className={cn(
                "h-1.5 flex-1 rounded-full",
                i <= indice ? "bg-[#8B1A1A]" : "bg-[#8B1A1A]/15",
              )}
            />
          ))}
        </div>

        <p className="text-xs uppercase tracking-[0.2em] text-[#8B1A1A]/70 font-medium">
          Foto {indice + 1} de {PASSOS.length}
        </p>
        <h1
          className="mt-2 text-2xl leading-tight text-[#2a1a1a]"
          style={{ fontFamily: '"Cormorant Garamond", Georgia, serif', fontWeight: 600 }}
        >
          {passo.titulo}
        </h1>
        <p className="mt-2 text-sm text-[#2a1a1a]/70">{passo.descricao}</p>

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

        {/* Pré-visualização ou área de upload */}
        <div className="mt-6">
          {imagemAtual ? (
            <div className="overflow-hidden rounded-2xl border border-[#8B1A1A]/15 bg-white">
              <img
                src={imagemAtual}
                alt={passo.titulo}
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
                  <span className="text-sm font-medium">Toque para enviar a foto</span>
                  <span className="text-xs text-[#2a1a1a]/60">Câmera ou galeria</span>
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

        {erro && (
          <p className="mt-3 text-sm text-[#8B1A1A]">{erro}</p>
        )}

        {/* Aviso de privacidade */}
        <div className="mt-6 flex items-start gap-2 rounded-lg bg-[#8B1A1A]/5 p-3 text-xs text-[#2a1a1a]/75">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#8B1A1A]" />
          <span>
            Suas fotos são usadas apenas para a análise e não são armazenadas em nenhum momento.
          </span>
        </div>

        {/* Ações */}
        <div className="mt-8 space-y-3">
          {!todasProntas && (
            <Button
              onClick={avancar}
              disabled={!imagemAtual || indice === PASSOS.length - 1}
              className="h-12 w-full bg-[#8B1A1A] text-[#F8F5EF] hover:bg-[#6f1414]"
            >
              Próxima foto
            </Button>
          )}

          {todasProntas && (
            <Button
              onClick={gerarCronograma}
              className="h-12 w-full bg-[#8B1A1A] text-[#F8F5EF] hover:bg-[#6f1414]"
            >
              <Upload className="mr-2 h-4 w-4" />
              Gerar meu cronograma
            </Button>
          )}

          {indice > 0 && !todasProntas && (
            <Button
              variant="ghost"
              onClick={() => setIndice(indice - 1)}
              className="h-11 w-full text-[#8B1A1A] hover:bg-[#8B1A1A]/10"
            >
              Voltar
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
