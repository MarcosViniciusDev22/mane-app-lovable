import { createFileRoute } from "@tanstack/react-router";
import { Calendar, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useMeuCronograma,
  CronogramaLoading,
  CronogramaError,
  CronogramaEmpty,
  type Conteudo,
} from "@/components/cronograma-data";

export const Route = createFileRoute("/app/cronograma")({
  head: () => ({ meta: [{ title: "Cronograma — Maneapp" }] }),
  component: CronogramaTab,
});

function CronogramaTab() {
  const q = useMeuCronograma();

  if (q.isLoading) return <CronogramaLoading />;
  if (q.error) return <CronogramaError onRetry={() => q.refetch()} />;

  const analise = q.data?.analise;
  const conteudo = (q.data?.cronograma?.conteudo ?? {}) as Conteudo;
  const dias = conteudo.cronograma_semanal ?? [];

  if (!analise || analise.status !== "pronto" || dias.length === 0) {
    return <CronogramaEmpty titulo="Seu plano semanal" />;
  }

  return (
    <div className="space-y-5 pt-2">
      <header>
        <p className="text-xs uppercase tracking-[0.22em] text-gold">Cronograma</p>
        <h1 className="mt-2 font-serif text-3xl text-foreground">Seu plano semanal.</h1>
        {conteudo.objetivo_principal && (
          <p className="mt-2 text-sm text-muted-foreground">
            Objetivo: {conteudo.objetivo_principal}
          </p>
        )}
      </header>

      {(conteudo.diagnostico || analise.diagnostico) && (
        <Card>
          <CardHeader>
            <CardTitle className="font-serif text-lg text-primary">Diagnóstico</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-line">
              {conteudo.diagnostico || analise.diagnostico}
            </p>
          </CardContent>
        </Card>
      )}

      {conteudo.solucao && (
        <Card>
          <CardHeader>
            <CardTitle className="font-serif text-lg text-primary">Solução</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-line">
              {conteudo.solucao}
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-serif text-lg text-primary">
            <Calendar className="h-4 w-4" /> Semana
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {dias.map((d, i) => (
            <div key={i} className="rounded-lg border border-border bg-muted/40 p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                {d.dia ?? `Dia ${i + 1}`}
              </p>
              <ul className="mt-2 space-y-1.5">
                {(d.tarefas ?? []).map((t, j) => (
                  <li key={j} className="flex gap-2 text-sm text-foreground/85">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                    <span>
                      {t.etapa && <strong className="text-foreground">{t.etapa}: </strong>}
                      {t.detalhe}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
