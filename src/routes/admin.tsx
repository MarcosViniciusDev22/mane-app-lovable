import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Loader2, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import {
  verificarAdmin,
  listarAnalises,
  getDetalheAnalise,
  liberarAcessoManual,
  cancelarPedido,
  apagarUsuario,
  getMetricas,
  type AdminAnaliseRow,
} from "@/lib/admin.functions";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const CRIMSON = "#6a262d";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: "Admin — Maneapp" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminPage,
});

// --- Status: rótulos e cores dos badges (enum real de analyses.status) ---
const STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  aguardando_pagamento: {
    label: "Aguardando pagamento",
    className: "bg-slate-200 text-slate-700 hover:bg-slate-200",
  },
  aguardando_questionario: {
    label: "Aguardando questionário",
    className: "bg-slate-200 text-slate-700 hover:bg-slate-200",
  },
  quiz_concluido: {
    label: "Quiz concluído",
    className: "bg-blue-100 text-blue-700 hover:bg-blue-100",
  },
  processando: {
    label: "Processando",
    className: "bg-amber-100 text-amber-800 hover:bg-amber-100",
  },
  pronto: {
    label: "Concluído",
    className: "bg-green-100 text-green-700 hover:bg-green-100",
  },
  erro: {
    label: "Falhou",
    className: "bg-red-100 text-red-700 hover:bg-red-100",
  },
};

const FILTROS: { value: string; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "aguardando_pagamento", label: "Aguardando pagamento" },
  { value: "aguardando_questionario", label: "Aguardando quiz" },
  { value: "quiz_concluido", label: "Quiz concluído" },
  { value: "processando", label: "Processando" },
  { value: "pronto", label: "Concluído" },
  { value: "erro", label: "Falhou" },
];

function StatusBadge({ status }: { status: string }) {
  const meta = STATUS_META[status] ?? {
    label: status,
    className: "bg-slate-200 text-slate-700",
  };
  return (
    <Badge variant="secondary" className={meta.className}>
      {meta.label}
    </Badge>
  );
}

function formatData(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function AdminPage() {
  const navigate = useNavigate();
  const [autorizado, setAutorizado] = useState<"checando" | "ok" | "negado">(
    "checando",
  );
  const checarAdmin = useServerFn(verificarAdmin);

  // Guard de UX. A proteção REAL é server-side: cada server fn revalida o
  // role. Aqui só evitamos renderizar a tela para quem não deve vê-la.
  useEffect(() => {
    let ativo = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!ativo) return;
      if (!data.session) {
        navigate({ to: "/entrar" as never });
        return;
      }
      try {
        const { isAdmin } = await checarAdmin();
        if (!ativo) return;
        if (isAdmin) {
          setAutorizado("ok");
        } else {
          setAutorizado("negado");
          navigate({ to: "/" as never });
        }
      } catch {
        if (!ativo) return;
        setAutorizado("negado");
        navigate({ to: "/" as never });
      }
    })();
    return () => {
      ativo = false;
    };
  }, [navigate, checarAdmin]);

  if (autorizado !== "ok") {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return <AdminDashboard />;
}

function MetricasCards() {
  const fetchMetricas = useServerFn(getMetricas);
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "metricas"],
    queryFn: () => fetchMetricas(),
    // Atualiza sozinho a cada minuto enquanto o painel está aberto.
    refetchInterval: 60_000,
  });

  const cards = [
    { label: "Ativos nas últimas 24h", valor: data?.ativos24h },
    { label: "Total de usuários", valor: data?.totalUsuarios },
  ];

  return (
    <div className="mb-6 grid grid-cols-2 gap-3 sm:max-w-md">
      {cards.map((c) => (
        <div key={c.label} className="rounded-lg border bg-card p-4">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">
            {c.label}
          </div>
          {isLoading ? (
            <Skeleton className="mt-2 h-8 w-12" />
          ) : (
            <div
              className="mt-1 text-3xl font-semibold"
              style={{ color: CRIMSON }}
            >
              {c.valor ?? 0}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function AdminDashboard() {
  const queryClient = useQueryClient();
  const fetchAnalises = useServerFn(listarAnalises);

  const [filtro, setFiltro] = useState<string>("todos");
  const [analiseAberta, setAnaliseAberta] = useState<AdminAnaliseRow | null>(
    null,
  );

  const { data: linhas, isLoading } = useQuery({
    queryKey: ["admin", "analises", filtro],
    queryFn: () =>
      fetchAnalises({
        data: filtro === "todos" ? {} : { status: filtro as never },
      }),
  });

  function recarregar() {
    queryClient.invalidateQueries({ queryKey: ["admin", "analises"] });
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <Toaster />
      <header
        className="px-6 py-5 text-white"
        style={{ backgroundColor: CRIMSON }}
      >
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <ShieldCheck className="h-6 w-6" />
          <div>
            <h1 className="text-lg font-semibold leading-tight">
              Painel administrativo
            </h1>
            <p className="text-sm text-white/80">Análises e pedidos</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-6">
        <MetricasCards />

        {/* Filtro por status (pills) */}
        <div className="mb-5 flex flex-wrap gap-2">
          {FILTROS.map((f) => {
            const ativo = filtro === f.value;
            return (
              <button
                key={f.value}
                onClick={() => setFiltro(f.value)}
                className="rounded-full border px-3 py-1.5 text-sm transition"
                style={
                  ativo
                    ? { backgroundColor: CRIMSON, color: "white", borderColor: CRIMSON }
                    : undefined
                }
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead>Data do pedido</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={4}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : !linhas || linhas.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="py-10 text-center text-muted-foreground"
                  >
                    Nenhuma análise encontrada.
                  </TableCell>
                </TableRow>
              ) : (
                linhas.map((row) => (
                  <TableRow
                    key={row.id}
                    className="cursor-pointer"
                    onClick={() => setAnaliseAberta(row)}
                  >
                    <TableCell>
                      <div className="font-medium">{row.nome ?? "—"}</div>
                      <div className="text-sm text-muted-foreground">
                        {row.email ?? "—"}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {formatData(row.dataPedido)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                    <TableCell
                      className="text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <AcaoContextual row={row} onConcluido={recarregar} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </main>

      <DetalhePainel
        row={analiseAberta}
        onClose={() => setAnaliseAberta(null)}
        onConcluido={recarregar}
      />
    </div>
  );
}

// --- Botão de ação contextual (varia por status) ---
function AcaoContextual({
  row,
  onConcluido,
}: {
  row: AdminAnaliseRow;
  onConcluido: () => void;
}) {
  if (row.status === "aguardando_pagamento") {
    return (
      <div className="flex justify-end gap-2">
        <LiberarAcessoBotao row={row} onConcluido={onConcluido} />
        <CancelarBotao row={row} onConcluido={onConcluido} />
      </div>
    );
  }
  if (row.status !== "pronto") {
    return <CancelarBotao row={row} onConcluido={onConcluido} />;
  }
  return <span className="text-sm text-muted-foreground">—</span>;
}

function LiberarAcessoBotao({
  row,
  onConcluido,
}: {
  row: AdminAnaliseRow;
  onConcluido: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const liberar = useServerFn(liberarAcessoManual);

  async function confirmar() {
    setEnviando(true);
    try {
      await liberar({ data: { analysisId: row.id } });
      toast.success(`Acesso liberado para ${row.nome ?? "cliente"}.`);
      onConcluido();
      setAberto(false);
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Não foi possível liberar o acesso.",
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <AlertDialog open={aberto} onOpenChange={setAberto}>
      <Button
        size="sm"
        style={{ backgroundColor: CRIMSON, color: "white" }}
        onClick={() => setAberto(true)}
      >
        Liberar acesso
      </Button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Liberar acesso manual</AlertDialogTitle>
          <AlertDialogDescription>
            Confirmar liberação manual para {row.nome ?? "este cliente"}? O
            pedido será marcado como pago e o cliente seguirá o fluxo normal
            (quiz → foto → cronograma).
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={enviando}>Voltar</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              confirmar();
            }}
            disabled={enviando}
            style={{ backgroundColor: CRIMSON }}
          >
            {enviando ? "Liberando…" : "Confirmar liberação"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function CancelarBotao({
  row,
  onConcluido,
}: {
  row: AdminAnaliseRow;
  onConcluido: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const cancelar = useServerFn(cancelarPedido);

  async function confirmar() {
    setEnviando(true);
    try {
      await cancelar({ data: { analysisId: row.id } });
      toast.success("Pedido cancelado. Estorno (se houver) deve ser feito no Mercado Pago.");
      onConcluido();
      setAberto(false);
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Não foi possível cancelar o pedido.",
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <AlertDialog open={aberto} onOpenChange={setAberto}>
      <Button
        size="sm"
        variant="outline"
        className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-700"
        onClick={() => setAberto(true)}
      >
        Cancelar
      </Button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancelar pedido</AlertDialogTitle>
          <AlertDialogDescription>
            Cancelar o pedido de {row.nome ?? "este cliente"}? O acesso será
            revogado e os pagamentos marcados como recusados.{" "}
            <strong>Não há estorno automático</strong> — o reembolso, se houver,
            é feito manualmente no painel do Mercado Pago.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={enviando}>Voltar</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              confirmar();
            }}
            disabled={enviando}
            className="bg-red-600 hover:bg-red-700"
          >
            {enviando ? "Cancelando…" : "Confirmar cancelamento"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// --- Painel de detalhe (Sheet lateral) ---
function DetalhePainel({
  row,
  onClose,
  onConcluido,
}: {
  row: AdminAnaliseRow | null;
  onClose: () => void;
  onConcluido: () => void;
}) {
  const fetchDetalhe = useServerFn(getDetalheAnalise);
  const { data: detalhe, isLoading } = useQuery({
    queryKey: ["admin", "detalhe", row?.id],
    queryFn: () => fetchDetalhe({ data: { analysisId: row!.id } }),
    enabled: !!row,
  });

  return (
    <Sheet open={!!row} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>Detalhe da análise</SheetTitle>
          <SheetDescription>
            {row?.nome ?? "—"} · {row?.email ?? "—"}
          </SheetDescription>
        </SheetHeader>

        {isLoading || !detalhe ? (
          <div className="space-y-3 px-4 py-6">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : (
          <div className="space-y-6 px-4 py-4">
            <Secao titulo="Situação">
              <div className="flex items-center gap-2">
                <StatusBadge status={detalhe.analise.status} />
                <span className="text-sm text-muted-foreground">
                  Criada em {formatData(detalhe.analise.created_at)}
                </span>
              </div>
              {detalhe.perfil?.whatsapp && (
                <Linha rotulo="WhatsApp" valor={detalhe.perfil.whatsapp} />
              )}
              <p className="mt-2 text-xs text-muted-foreground">
                Fotos não são armazenadas — trafegam só na memória do navegador
                e são descartadas após a IA.
              </p>
            </Secao>

            <Secao titulo="Pagamentos">
              {detalhe.pagamentos.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhum pagamento registrado.
                </p>
              ) : (
                <div className="space-y-2">
                  {detalhe.pagamentos.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-md border p-2 text-sm"
                    >
                      <div className="flex justify-between">
                        <span className="font-medium">
                          R$ {Number(p.valor).toFixed(2)}
                        </span>
                        <span className="text-muted-foreground">
                          {p.status}
                        </span>
                      </div>
                      <Linha rotulo="Método" valor={p.metodo ?? "—"} />
                      <Linha
                        rotulo="ID Mercado Pago"
                        valor={p.mp_payment_id ?? "—"}
                      />
                      <Linha rotulo="Data" valor={formatData(p.created_at)} />
                    </div>
                  ))}
                </div>
              )}
            </Secao>

            {detalhe.analise.status === "erro" && (
              <Secao titulo="Erro">
                <p className="text-sm text-red-700">
                  A análise está com status de falha. (O schema atual não guarda
                  o texto do erro — verifique os logs do servidor.)
                </p>
              </Secao>
            )}

            <Secao titulo="Quiz (respostas)">
              <Json data={detalhe.analise.respostas_quiz} />
            </Secao>

            {(detalhe.analise.perfil_capilar ||
              detalhe.analise.diagnostico) && (
              <Secao titulo="Diagnóstico da IA">
                {detalhe.analise.perfil_capilar && (
                  <Linha
                    rotulo="Perfil capilar"
                    valor={detalhe.analise.perfil_capilar}
                  />
                )}
                {detalhe.analise.diagnostico && (
                  <p className="whitespace-pre-wrap text-sm">
                    {detalhe.analise.diagnostico}
                  </p>
                )}
              </Secao>
            )}

            <Secao titulo="Cronograma gerado">
              {detalhe.cronograma ? (
                <Json data={detalhe.cronograma} />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Cronograma ainda não gerado.
                </p>
              )}
            </Secao>

            {/* Ações dentro do painel */}
            <div className="flex flex-wrap gap-2 border-t pt-4">
              {detalhe.analise.status === "aguardando_pagamento" && (
                <LiberarAcessoBotao
                  row={row!}
                  onConcluido={() => {
                    onConcluido();
                    onClose();
                  }}
                />
              )}
              {detalhe.analise.status !== "pronto" && (
                <CancelarBotao
                  row={row!}
                  onConcluido={() => {
                    onConcluido();
                    onClose();
                  }}
                />
              )}
            </div>

            {/* Zona de perigo — apagar usuário (irreversível) */}
            <div className="rounded-md border border-red-200 bg-red-50/50 p-4">
              <h3 className="text-sm font-semibold text-red-700">
                Zona de perigo
              </h3>
              <p className="mt-1 mb-3 text-xs text-red-700/80">
                Apagar o usuário remove a conta e <strong>todos</strong> os
                dados dele (perfil, todas as análises, pagamentos e
                cronogramas). Ação irreversível e sem estorno.
              </p>
              <ApagarUsuarioBotao
                userId={detalhe.analise.user_id}
                nome={detalhe.perfil?.nome ?? row?.nome ?? null}
                email={detalhe.perfil?.email ?? row?.email ?? null}
                onConcluido={() => {
                  onConcluido();
                  onClose();
                }}
              />
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function ApagarUsuarioBotao({
  userId,
  nome,
  email,
  onConcluido,
}: {
  userId: string;
  nome: string | null;
  email: string | null;
  onConcluido: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [confirmacao, setConfirmacao] = useState("");
  const apagar = useServerFn(apagarUsuario);

  // Exige digitar APAGAR para confirmar — barreira contra clique acidental.
  const podeApagar = confirmacao.trim().toUpperCase() === "APAGAR" && !enviando;

  async function confirmar() {
    setEnviando(true);
    try {
      await apagar({ data: { userId } });
      toast.success(`Usuário ${nome ?? email ?? ""} apagado.`);
      onConcluido();
      setAberto(false);
      setConfirmacao("");
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Não foi possível apagar o usuário.",
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <AlertDialog
      open={aberto}
      onOpenChange={(o) => {
        setAberto(o);
        if (!o) setConfirmacao("");
      }}
    >
      <Button
        size="sm"
        variant="destructive"
        onClick={() => setAberto(true)}
        className="gap-1.5"
      >
        <Trash2 className="h-4 w-4" />
        Apagar usuário
      </Button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Apagar usuário</AlertDialogTitle>
          <AlertDialogDescription>
            Você vai apagar <strong>{nome ?? "este usuário"}</strong>
            {email ? ` (${email})` : ""} e <strong>todos</strong> os dados dele.
            Isso não pode ser desfeito. Digite <strong>APAGAR</strong> para
            confirmar.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <input
          autoFocus
          value={confirmacao}
          onChange={(e) => setConfirmacao(e.target.value)}
          placeholder="APAGAR"
          className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
        />
        <AlertDialogFooter>
          <AlertDialogCancel disabled={enviando}>Voltar</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              if (podeApagar) confirmar();
            }}
            disabled={!podeApagar}
            className="bg-red-600 hover:bg-red-700"
          >
            {enviando ? "Apagando…" : "Apagar definitivamente"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Secao({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        {titulo}
      </h3>
      {children}
    </section>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-muted-foreground">{rotulo}</span>
      <span className="break-all text-right">{valor}</span>
    </div>
  );
}

function Json({ data }: { data: unknown }) {
  if (data == null) {
    return <p className="text-sm text-muted-foreground">—</p>;
  }
  return (
    <pre className="max-h-72 overflow-auto rounded-md bg-muted p-3 text-xs">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}
