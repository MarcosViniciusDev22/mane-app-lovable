import { createFileRoute } from "@tanstack/react-router";
import { ShoppingBag } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useMeuCronograma,
  CronogramaLoading,
  CronogramaError,
  CronogramaEmpty,
  type Conteudo,
} from "@/components/cronograma-data";

export const Route = createFileRoute("/app/produtos")({
  head: () => ({ meta: [{ title: "Produtos — Maneapp" }] }),
  component: ProdutosTab,
});

function ProdutosTab() {
  const q = useMeuCronograma();

  if (q.isLoading) return <CronogramaLoading />;
  if (q.error) return <CronogramaError onRetry={() => q.refetch()} />;

  const analise = q.data?.analise;
  const conteudo = (q.data?.cronograma?.conteudo ?? {}) as Conteudo;
  const produtos = conteudo.produtos_recomendados ?? [];

  if (!analise || analise.status !== "pronto" || produtos.length === 0) {
    return <CronogramaEmpty titulo="Sua estante" />;
  }

  return (
    <div className="space-y-5 pt-2">
      <header>
        <p className="text-xs uppercase tracking-[0.22em] text-gold">Produtos</p>
        <h1 className="mt-2 font-serif text-3xl text-foreground">Sua estante.</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Indicações para cada etapa do seu cronograma.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-serif text-lg text-primary">
            <ShoppingBag className="h-4 w-4" /> Recomendados
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {produtos.map((p, i) => (
            <div
              key={i}
              className="border-b border-border pb-4 last:border-0 last:pb-0"
            >
              {p.tipo && (
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  {p.tipo}
                </p>
              )}
              {p.premium && (
                <p className="mt-1 text-sm text-foreground">
                  <span className="font-medium text-gold">Premium:</span> {p.premium}
                </p>
              )}
              {p.intermediario && (
                <p className="text-sm text-foreground">
                  <span className="font-medium text-muted-foreground">Intermediário:</span>{" "}
                  {p.intermediario}
                </p>
              )}
              {p.como_usar && (
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {p.como_usar}
                </p>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
