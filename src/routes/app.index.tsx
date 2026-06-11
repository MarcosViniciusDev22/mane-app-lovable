import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  useMeuCronograma,
  CronogramaLoading,
  CronogramaError,
  CronogramaEmpty,
  type Conteudo,
  type DiaSemana,
} from "@/components/cronograma-data";

export const Route = createFileRoute("/app/")({
  head: () => ({
    meta: [
      { title: "Hoje — Maneapp" },
      { name: "description", content: "Seu cronograma capilar de hoje." },
    ],
  }),
  component: HojePage,
});

const DIAS = [
  "domingo",
  "segunda",
  "terça",
  "quarta",
  "quinta",
  "sexta",
  "sábado",
];

// Normaliza para casar nomes de dia vindos da IA ("Terça-feira", "TERÇA", etc.).
function normaliza(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(new RegExp("[\\u0300-\\u036f]", "g"), "")
    .replace(/-?feira/g, "")
    .trim();
}

function diaDeHoje(dias: DiaSemana[]): DiaSemana | undefined {
  const hoje = normaliza(DIAS[new Date().getDay()]);
  return dias.find((d) => d.dia && normaliza(d.dia).startsWith(hoje));
}

function chaveHoje() {
  return `maneapp:feito:${new Date().toISOString().slice(0, 10)}`;
}

function carregar(chave: string): Set<number> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(chave);
    return raw ? new Set(JSON.parse(raw) as number[]) : new Set();
  } catch {
    return new Set();
  }
}

function HojePage() {
  const q = useMeuCronograma();

  const conteudo = (q.data?.cronograma?.conteudo ?? {}) as Conteudo;
  const dias = conteudo.cronograma_semanal ?? [];
  const hoje = useMemo(() => diaDeHoje(dias), [dias]);
  const tarefas = hoje?.tarefas ?? [];

  const chave = chaveHoje();
  const [feitas, setFeitas] = useState<Set<number>>(() => carregar(chave));

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(chave, JSON.stringify([...feitas]));
  }, [chave, feitas]);

  function alternar(i: number) {
    setFeitas((prev) => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });
  }

  if (q.isLoading) return <CronogramaLoading />;
  if (q.error) return <CronogramaError onRetry={() => q.refetch()} />;

  const analise = q.data?.analise;
  if (!analise || analise.status !== "pronto" || dias.length === 0) {
    return <CronogramaEmpty titulo="Seu ritual de hoje" />;
  }

  const total = tarefas.length;
  const concluidas = tarefas.filter((_, i) => feitas.has(i)).length;
  const tudoFeito = total > 0 && concluidas === total;

  return (
    <div className="space-y-5 pt-2">
      <header>
        <p className="text-xs uppercase tracking-[0.22em] text-gold">Hoje</p>
        <h1 className="mt-2 font-serif text-3xl capitalize text-foreground">
          {hoje?.dia ?? "Seu ritual"}
        </h1>
        {total > 0 && (
          <p className="mt-2 text-sm text-muted-foreground">
            {tudoFeito
              ? "Tudo feito por hoje. 👏"
              : `${concluidas} de ${total} concluídas`}
          </p>
        )}
      </header>

      {total === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="font-serif text-xl text-foreground">Dia de descanso.</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Nada no cronograma para hoje — deixe o cabelo respirar.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {tarefas.map((t, i) => {
            const feito = feitas.has(i);
            return (
              <Card
                key={i}
                onClick={() => alternar(i)}
                className="cursor-pointer transition-colors active:bg-muted/60"
              >
                <CardContent className="flex items-start gap-3 py-4">
                  <Checkbox
                    checked={feito}
                    onCheckedChange={() => alternar(i)}
                    onClick={(e) => e.stopPropagation()}
                    className="mt-0.5"
                  />
                  <div className={feito ? "opacity-50" : ""}>
                    {t.etapa && (
                      <p
                        className={`text-sm font-semibold text-foreground ${
                          feito ? "line-through" : ""
                        }`}
                      >
                        {t.etapa}
                      </p>
                    )}
                    {t.detalhe && (
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {t.detalhe}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
