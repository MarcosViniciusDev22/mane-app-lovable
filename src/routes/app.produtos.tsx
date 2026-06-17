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

const FAIXA_LABEL: Record<string, string> = {
  "custo-beneficio": "Custo-benefício",
  intermediario: "Intermediário",
  premium: "Premium",
};

function ProdutosTab() {
  const q = useMeuCronograma();

  if (q.isLoading) return <CronogramaLoading />;
  if (q.error) return <CronogramaError onRetry={() => q.refetch()} />;

  const analise = q.data?.analise;
  const conteudo = (q.data?.cronograma?.conteudo ?? {}) as Conteudo;
  const categorias = conteudo.categorias ?? [];
  const legado = conteudo.produtos_recomendados ?? [];
  const temProdutos = categorias.length > 0 || legado.length > 0;

  if (!analise || analise.status !== "pronto" || !temProdutos) {
    return <CronogramaEmpty titulo="Sua estante" />;
  }

  return (
    <div className="space-y-5 pt-2">
      <header>
        <p className="text-xs uppercase tracking-[0.22em] text-gold">
          Produtos
        </p>
        <h1 className="mt-2 font-serif text-3xl text-foreground">
          Sua estante.
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Indicações para cada etapa do seu cronograma.
        </p>
      </header>

      {/* Formato atual: produtos por categoria, validados pelo catálogo. */}
      {categorias.map((cat, i) => (
        <Card key={i}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-serif text-lg text-primary">
              <ShoppingBag className="h-4 w-4" /> {cat.categoria || "Produtos"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {cat.texto_explicativo && (
              <p className="text-sm leading-relaxed text-muted-foreground">
                {cat.texto_explicativo}
              </p>
            )}
            <div className="space-y-3">
              {(cat.produtos_recomendados ?? []).map((p, j) => (
                <div
                  key={p.produto_id ?? j}
                  className="border-b border-border pb-3 last:border-0 last:pb-0"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm font-medium text-foreground">
                      {p.nome_produto}
                    </p>
                    {p.faixa_preco && (
                      <span className="shrink-0 text-xs font-semibold uppercase tracking-wider text-gold">
                        {FAIXA_LABEL[p.faixa_preco] ?? p.faixa_preco}
                      </span>
                    )}
                  </div>
                  {p.descricao_produto && (
                    <p className="text-sm text-muted-foreground">
                      {p.descricao_produto}
                    </p>
                  )}
                  {p.preco_referencia && (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {p.preco_referencia}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}

      {/* Fallback: cronogramas antigos (formato legado premium/intermediário). */}
      {categorias.length === 0 && legado.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-serif text-lg text-primary">
              <ShoppingBag className="h-4 w-4" /> Recomendados
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {legado.map((p, i) => (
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
                    <span className="font-medium text-gold">Premium:</span>{" "}
                    {p.premium}
                  </p>
                )}
                {p.intermediario && (
                  <p className="text-sm text-foreground">
                    <span className="font-medium text-muted-foreground">
                      Intermediário:
                    </span>{" "}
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
      )}
    </div>
  );
}
