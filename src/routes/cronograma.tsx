import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Calendar, CheckCircle2, Loader2, Sparkles, AlertTriangle, ShoppingBag, Lightbulb } from "lucide-react";
import { getMeuCronograma } from "@/lib/cronograma.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/cronograma")({
  head: () => ({
    meta: [{ title: "Seu cronograma capilar — Maneapp" }],
  }),
  component: CronogramaPage,
});

type Tarefa = { etapa?: string; detalhe?: string };
type DiaSemana = { dia?: string; tarefas?: Tarefa[] };
type Produto = {
  tipo?: string;
  premium?: string;
  intermediario?: string;
  como_usar?: string;
  link_afiliado?: string;
};
type Conteudo = {
  nome_cliente?: string;
  perfil_capilar?: string;
  diagnostico?: string;
  solucao?: string;
  objetivo_principal?: string;
  cronograma_semanal?: DiaSemana[];
  produtos_recomendados?: Produto[];
  dicas_extras?: string[];
  aviso_queda?: string;
  expectativa?: string;
};

function CronogramaPage() {
  const navigate = useNavigate();
  const q = useQuery({
    queryKey: ["meu-cronograma"],
    queryFn: () => getMeuCronograma(),
  });

  // Se ainda não estiver pronto, volta para upload (ou pagamento).
  useEffect(() => {
    if (q.isLoading) return;
    const a = q.data?.analise;
    if (!a) {
      navigate({ to: "/pagamento" });
      return;
    }
    if (!a.pago) {
      navigate({ to: "/pagamento" });
      return;
    }
    if (a.status !== "pronto" || !q.data?.cronograma) {
      navigate({ to: "/upload-fotos" });
    }
  }, [q.isLoading, q.data, navigate]);

  if (q.isLoading) {
    return (
      <div className="min-h-screen bg-[#F8F5EF] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#8B1A1A]" />
      </div>
    );
  }

  if (q.error) {
    return (
      <div className="min-h-screen bg-[#F8F5EF] flex items-center justify-center px-6">
        <div className="max-w-md text-center">
          <AlertTriangle className="mx-auto h-10 w-10 text-[#8B1A1A]" />
          <p className="mt-4 text-sm text-[#2a1a1a]/80">Não conseguimos carregar seu cronograma.</p>
          <Button onClick={() => q.refetch()} className="mt-4 bg-[#8B1A1A] text-[#F8F5EF]">
            Tentar novamente
          </Button>
        </div>
      </div>
    );
  }

  const conteudo = (q.data?.cronograma?.conteudo ?? {}) as Conteudo;
  const analise = q.data?.analise;
  if (!analise || analise.status !== "pronto") return null;

  return (
    <div className="min-h-screen bg-[#F8F5EF] text-[#2a1a1a] pb-16">
      {/* Topo */}
      <header className="bg-[#8B1A1A] text-[#F8F5EF] px-5 pt-8 pb-10">
        <div className="mx-auto max-w-md">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#C9A84C]">
            <Sparkles className="h-3.5 w-3.5" />
            Seu cronograma está pronto
          </div>
          <h1
            className="mt-3 text-3xl leading-tight"
            style={{ fontFamily: '"Cormorant Garamond", Georgia, serif', fontWeight: 600 }}
          >
            {conteudo.nome_cliente
              ? `Olá, ${conteudo.nome_cliente}`
              : "Seu cronograma capilar"}
          </h1>
          {conteudo.objetivo_principal && (
            <p className="mt-3 text-sm text-[#F8F5EF]/85">
              Objetivo: {conteudo.objetivo_principal}
            </p>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-md px-5 -mt-6 space-y-5">
        {/* Perfil + Diagnóstico */}
        {(conteudo.perfil_capilar || analise.perfil_capilar) && (
          <Card titulo="Seu perfil capilar">
            <p className="text-sm leading-relaxed text-[#2a1a1a]/85">
              {conteudo.perfil_capilar || analise.perfil_capilar}
            </p>
          </Card>
        )}
        {(conteudo.diagnostico || analise.diagnostico) && (
          <Card titulo="Diagnóstico">
            <p className="text-sm leading-relaxed text-[#2a1a1a]/85 whitespace-pre-line">
              {conteudo.diagnostico || analise.diagnostico}
            </p>
          </Card>
        )}
        {conteudo.solucao && (
          <Card titulo="Solução">
            <p className="text-sm leading-relaxed text-[#2a1a1a]/85 whitespace-pre-line">
              {conteudo.solucao}
            </p>
          </Card>
        )}

        {/* Cronograma semanal */}
        {Array.isArray(conteudo.cronograma_semanal) && conteudo.cronograma_semanal.length > 0 && (
          <Card titulo="Cronograma semanal" icone={<Calendar className="h-4 w-4" />}>
            <div className="space-y-3">
              {conteudo.cronograma_semanal.map((d, i) => (
                <div key={i} className="rounded-lg border border-[#8B1A1A]/10 bg-[#F8F5EF] p-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#8B1A1A]">
                    {d.dia ?? `Dia ${i + 1}`}
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {(d.tarefas ?? []).map((t, j) => (
                      <li key={j} className="flex gap-2 text-sm text-[#2a1a1a]/85">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A84C]" />
                        <span>
                          {t.etapa && <strong className="text-[#2a1a1a]">{t.etapa}: </strong>}
                          {t.detalhe}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Produtos */}
        {Array.isArray(conteudo.produtos_recomendados) && conteudo.produtos_recomendados.length > 0 && (
          <Card titulo="Produtos recomendados" icone={<ShoppingBag className="h-4 w-4" />}>
            <div className="space-y-4">
              {conteudo.produtos_recomendados.map((p, i) => (
                <div key={i} className="border-b border-[#8B1A1A]/10 pb-4 last:border-0 last:pb-0">
                  {p.tipo && (
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#8B1A1A]">
                      {p.tipo}
                    </p>
                  )}
                  {p.premium && (
                    <p className="mt-1 text-sm">
                      <span className="text-[#C9A84C] font-medium">Premium:</span> {p.premium}
                    </p>
                  )}
                  {p.intermediario && (
                    <p className="text-sm">
                      <span className="text-[#2a1a1a]/60 font-medium">Intermediário:</span> {p.intermediario}
                    </p>
                  )}
                  {p.como_usar && (
                    <p className="mt-2 text-xs leading-relaxed text-[#2a1a1a]/70">{p.como_usar}</p>
                  )}
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Dicas */}
        {Array.isArray(conteudo.dicas_extras) && conteudo.dicas_extras.length > 0 && (
          <Card titulo="Dicas extras" icone={<Lightbulb className="h-4 w-4" />}>
            <ul className="space-y-2">
              {conteudo.dicas_extras.map((d, i) => (
                <li key={i} className="flex gap-2 text-sm text-[#2a1a1a]/85">
                  <span className="text-[#C9A84C]">•</span>
                  <span>{d}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {/* Aviso */}
        {conteudo.aviso_queda && (
          <div className="rounded-xl border border-[#C9A84C]/40 bg-[#C9A84C]/10 p-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#8B1A1A]" />
              <p className="text-xs leading-relaxed text-[#2a1a1a]/85">{conteudo.aviso_queda}</p>
            </div>
          </div>
        )}

        {/* Expectativa */}
        {conteudo.expectativa && (
          <Card titulo="O que esperar">
            <p className="text-sm leading-relaxed text-[#2a1a1a]/85">{conteudo.expectativa}</p>
          </Card>
        )}
      </div>
    </div>
  );
}

function Card({
  titulo,
  icone,
  children,
}: {
  titulo: string;
  icone?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-white border border-[#8B1A1A]/10 p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-2 text-[#8B1A1A]">
        {icone}
        <h2
          className="text-lg"
          style={{ fontFamily: '"Cormorant Garamond", Georgia, serif', fontWeight: 600 }}
        >
          {titulo}
        </h2>
      </div>
      {children}
    </section>
  );
}
