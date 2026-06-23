import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Loader2, AlertTriangle, Sparkles } from "lucide-react";
import { getMeuCronograma } from "@/lib/cronograma.functions";

// Tipos do JSON gerado pela IA e salvo em schedules.conteudo.
export type Tarefa = { etapa?: string; detalhe?: string };
export type DiaSemana = { dia?: string; tarefas?: Tarefa[] };
// Formato legado (cronogramas gerados antes da Fase 2B). Mantido para não
// quebrar a exibição de quem já tem cronograma salvo nesse formato.
export type Produto = {
  tipo?: string;
  premium?: string;
  intermediario?: string;
  como_usar?: string;
  link_afiliado?: string;
};
// Produto recomendado pela IA, já validado e enriquecido a partir do catálogo
// (resolvido por produto_id no servidor — ver gerar-cronograma.server.ts).
export type ProdutoRecomendado = {
  produto_id?: string;
  categoria?: string;
  nome_produto?: string;
  descricao_produto?: string | null;
  faixa_preco?: string;
  preco_referencia?: string | null;
};
export type CategoriaProdutos = {
  categoria?: string;
  texto_explicativo?: string;
  produtos_recomendados?: ProdutoRecomendado[];
};
export type Conteudo = {
  nome_cliente?: string;
  perfil_capilar?: string;
  diagnostico?: string;
  solucao?: string;
  objetivo_principal?: string;
  cronograma_semanal?: DiaSemana[];
  categorias?: CategoriaProdutos[];
  produtos_recomendados?: Produto[]; // legado
  dicas_extras?: string[];
  aviso_queda?: string;
  expectativa?: string;
};

// Busca a análise mais recente + cronograma. Compartilhado entre as abas
// (react-query deduplica pela mesma queryKey, então as duas telas reaproveitam o cache).
export function useMeuCronograma() {
  return useQuery({
    queryKey: ["meu-cronograma"],
    queryFn: () => getMeuCronograma(),
  });
}

export function CronogramaLoading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Loader2 className="h-7 w-7 animate-spin" style={{ color: "var(--mane-dourado)" }} />
    </div>
  );
}

export function CronogramaError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <AlertTriangle className="h-9 w-9" style={{ color: "var(--mane-dourado)" }} />
      <p className="mt-3 text-sm" style={{ color: "var(--mane-texto-sec)" }}>
        Não conseguimos carregar seus dados.
      </p>
      <button
        onClick={onRetry}
        className="mt-4 rounded-xl px-4 py-2.5 text-sm font-semibold"
        style={{ background: "var(--mane-verde)", color: "var(--mane-bege)" }}
      >
        Tentar novamente
      </button>
    </div>
  );
}

// Estado vazio: usuário ainda não tem cronograma pronto.
export function CronogramaEmpty({ titulo }: { titulo: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <Sparkles className="h-9 w-9" style={{ color: "var(--mane-dourado)" }} />
      <h1
        className="mt-4 text-2xl"
        style={{ fontFamily: "var(--mane-font-display)", fontWeight: 700, color: "var(--mane-bege)" }}
      >
        {titulo}
      </h1>
      <p className="mt-2 max-w-xs text-sm leading-relaxed" style={{ color: "var(--mane-texto-sec)" }}>
        Seu cronograma ainda não está pronto. Faça seu diagnóstico para liberar
        seu plano personalizado.
      </p>
      <Link
        to="/quiz"
        className="mt-5 rounded-xl px-4 py-2.5 text-sm font-semibold"
        style={{ background: "var(--mane-verde)", color: "var(--mane-bege)" }}
      >
        Fazer meu diagnóstico
      </Link>
    </div>
  );
}
