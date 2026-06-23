import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  IconDroplet,
  IconCheck,
  IconChevronRight,
  IconCameraPlus,
  IconSparkles,
  IconHelpCircle,
} from "@tabler/icons-react";
import {
  useMeuCronograma,
  CronogramaLoading,
  CronogramaError,
  CronogramaEmpty,
  type Conteudo,
  type DiaSemana,
} from "@/components/cronograma-data";
import { BottomSheet } from "@/components/BottomSheet";
import { EvolucaoSheet } from "@/components/EvolucaoSheet";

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

function saudacao() {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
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
  const [porque, setPorque] = useState(false);
  const [evolucao, setEvolucao] = useState(false);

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

  const nome = (conteudo.nome_cliente || "").split(" ")[0];
  const diaNome = DIAS[new Date().getDay()];
  const principal = tarefas[0];
  const secundarias = tarefas.slice(1);
  const explicacao = conteudo.solucao || conteudo.objetivo_principal;

  return (
    <div style={{ paddingTop: "4px" }}>
      {/* Eyebrow + título */}
      <p style={eyebrow}>
        Hoje · {diaNome}
      </p>
      <h1 style={tituloPrincipal}>
        {saudacao()}
        {nome ? `, ${nome}.` : "."}
      </h1>
      <p style={subHeader}>
        {tarefas.length > 0 ? "Dia de tratamento" : "Dia de descanso"}
      </p>

      {/* Evo bar — abre a linha do tempo de evolução */}
      <button type="button" onClick={() => setEvolucao(true)} style={evoBar}>
        <span style={evoIcon}>
          <IconCameraPlus size={18} stroke={1.6} />
        </span>
        <span style={{ flex: 1, textAlign: "left" }}>
          <span style={evoTitulo}>Acompanhe sua evolução</span>
          <span style={evoSub}>Veja a diferença real ao longo do tempo</span>
        </span>
        <IconChevronRight
          size={18}
          stroke={1.6}
          style={{ color: "var(--mane-texto-ter)", flexShrink: 0 }}
        />
      </button>

      {tarefas.length === 0 ? (
        <div style={descansoCard}>
          <p
            style={{
              fontFamily: "var(--mane-font-display)",
              fontSize: "18px",
              fontWeight: 700,
              color: "var(--mane-bege)",
              marginBottom: "4px",
            }}
          >
            Dia de descanso.
          </p>
          <p style={{ fontSize: "12px", color: "var(--mane-texto-sec)" }}>
            Nada no cronograma para hoje — deixe o cabelo respirar.
          </p>
        </div>
      ) : (
        <>
          {/* CTA principal */}
          {principal && (
            <CtaCard
              etapa={principal.etapa}
              detalhe={principal.detalhe}
              done={feitas.has(0)}
              onClick={() => alternar(0)}
            />
          )}

          {/* Por que essa ordem importa */}
          {explicacao && (
            <button
              type="button"
              onClick={() => setPorque(true)}
              style={porqueLink}
            >
              <IconHelpCircle size={12} stroke={1.8} /> Por que essa ordem importa?
            </button>
          )}

          {/* Também hoje */}
          {secundarias.length > 0 && (
            <>
              <p style={tambemHoje}>Também hoje</p>
              {secundarias.map((t, idx) => {
                const i = idx + 1;
                const done = feitas.has(i);
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => alternar(i)}
                    style={{ ...chip, opacity: done ? 0.5 : 1 }}
                  >
                    <span style={chipIcon}>
                      <IconSparkles size={14} stroke={1.6} />
                    </span>
                    <span
                      style={{
                        fontSize: "12px",
                        fontWeight: 500,
                        color: "var(--mane-texto)",
                        flex: 1,
                        textAlign: "left",
                        textDecoration: done ? "line-through" : "none",
                      }}
                    >
                      {t.etapa || t.detalhe}
                    </span>
                    <span
                      style={{
                        width: "20px",
                        height: "20px",
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                        background: done ? "var(--mane-verde)" : "transparent",
                        border: done
                          ? "1.5px solid #3c6d50"
                          : "1.5px solid rgba(255,255,255,0.15)",
                        color: "var(--mane-bege)",
                      }}
                    >
                      {done && <IconCheck size={12} stroke={2.5} />}
                    </span>
                  </button>
                );
              })}
            </>
          )}
        </>
      )}

      {/* Sheet "Por que isso?" */}
      <BottomSheet
        open={porque}
        onClose={() => setPorque(false)}
        eyebrow={<><IconHelpCircle size={11} stroke={2} /> Por que isso?</>}
        titulo={principal?.etapa ?? "A ordem do seu ritual"}
      >
        <p
          style={{
            fontSize: "13px",
            color: "var(--mane-texto-sec)",
            lineHeight: 1.6,
            whiteSpace: "pre-line",
          }}
        >
          {explicacao}
        </p>
      </BottomSheet>

      {/* Sheet "Sua linha do tempo" — acompanhamento de evolução */}
      <EvolucaoSheet open={evolucao} onClose={() => setEvolucao(false)} />
    </div>
  );
}

function CtaCard({
  etapa,
  detalhe,
  done,
  onClick,
}: {
  etapa?: string;
  detalhe?: string;
  done: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        width: "100%",
        background: done ? "var(--mane-glass)" : "var(--mane-verde)",
        border: done
          ? "1px solid rgba(157,181,166,0.3)"
          : "1px solid #2c4d3c",
        borderRadius: "var(--mane-radius-card-lg)",
        padding: "14px 15px",
        marginBottom: "10px",
        display: "flex",
        alignItems: "center",
        gap: "11px",
        cursor: "pointer",
        transition: "var(--mane-transition)",
        textAlign: "left",
      }}
    >
      <span
        style={{
          width: "38px",
          height: "38px",
          background: "rgba(0,0,0,.25)",
          borderRadius: "var(--mane-radius-icon)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--mane-bege)",
          flexShrink: 0,
        }}
      >
        {done ? <IconCheck size={18} stroke={2} /> : <IconDroplet size={18} stroke={1.6} />}
      </span>
      <span style={{ flex: 1 }}>
        <span
          style={{
            display: "block",
            fontSize: "14px",
            fontWeight: 600,
            color: "var(--mane-bege)",
            marginBottom: "2px",
          }}
        >
          {etapa || detalhe}
        </span>
        <span
          style={{
            display: "block",
            fontSize: "11px",
            color: done ? "var(--mane-verde-claro)" : "rgba(232,221,199,.55)",
          }}
        >
          {done ? "Concluído · bom trabalho" : detalhe}
        </span>
      </span>
      <span
        style={{
          width: "22px",
          height: "22px",
          borderRadius: "50%",
          border: done ? "none" : "1.5px solid rgba(232,221,199,0.35)",
          background: done ? "rgba(157,181,166,0.25)" : "transparent",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          color: "var(--mane-verde-claro)",
        }}
      >
        {done && <IconCheck size={13} stroke={2.5} />}
      </span>
    </button>
  );
}

const eyebrow: React.CSSProperties = {
  fontSize: "10px",
  fontWeight: 600,
  letterSpacing: ".14em",
  color: "var(--mane-dourado)",
  textTransform: "uppercase",
  marginBottom: "3px",
};
const tituloPrincipal: React.CSSProperties = {
  fontFamily: "var(--mane-font-display)",
  fontSize: "26px",
  fontWeight: 700,
  color: "var(--mane-bege)",
  lineHeight: 1.1,
  marginBottom: "4px",
};
const subHeader: React.CSSProperties = {
  fontSize: "11px",
  color: "var(--mane-texto-ter)",
  marginBottom: "16px",
};
const evoBar: React.CSSProperties = {
  width: "100%",
  background: "var(--mane-glass)",
  border: "1px dashed rgba(201,184,150,0.3)",
  borderRadius: "var(--mane-radius-card)",
  padding: "11px 13px",
  marginBottom: "14px",
  display: "flex",
  alignItems: "center",
  gap: "10px",
  cursor: "pointer",
  transition: "var(--mane-transition)",
};
const evoIcon: React.CSSProperties = {
  width: "32px",
  height: "32px",
  borderRadius: "var(--mane-radius-icon)",
  background: "var(--mane-glass)",
  border: "1px solid var(--mane-glass-border)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "var(--mane-dourado)",
  flexShrink: 0,
};
const evoTitulo: React.CSSProperties = {
  display: "block",
  fontSize: "13px",
  fontWeight: 600,
  color: "var(--mane-bege)",
};
const evoSub: React.CSSProperties = {
  display: "block",
  fontSize: "10px",
  color: "var(--mane-texto-ter)",
  marginTop: "1px",
};
const descansoCard: React.CSSProperties = {
  background: "var(--mane-glass)",
  border: "1px solid var(--mane-glass-border)",
  borderRadius: "var(--mane-radius-card-lg)",
  padding: "22px 16px",
  textAlign: "center",
};
const porqueLink: React.CSSProperties = {
  fontSize: "10px",
  color: "var(--mane-dourado)",
  display: "inline-flex",
  alignItems: "center",
  gap: "3px",
  marginTop: "1px",
  marginBottom: "16px",
  cursor: "pointer",
  fontWeight: 500,
  background: "none",
  border: "none",
  padding: 0,
};
const tambemHoje: React.CSSProperties = {
  fontSize: "10px",
  fontWeight: 600,
  letterSpacing: ".14em",
  color: "var(--mane-texto-ter)",
  textTransform: "uppercase",
  marginBottom: "9px",
};
const chip: React.CSSProperties = {
  width: "100%",
  background: "var(--mane-glass)",
  border: "1px solid var(--mane-glass-border)",
  borderRadius: "10px",
  padding: "10px 11px",
  marginBottom: "7px",
  display: "flex",
  alignItems: "center",
  gap: "9px",
  cursor: "pointer",
  transition: "var(--mane-transition)",
};
const chipIcon: React.CSSProperties = {
  width: "26px",
  height: "26px",
  borderRadius: "var(--mane-radius-icon-sm)",
  background: "var(--mane-glass)",
  border: "1px solid var(--mane-glass-border)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "var(--mane-dourado)",
  flexShrink: 0,
};
