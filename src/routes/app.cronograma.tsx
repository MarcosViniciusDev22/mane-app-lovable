import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  IconStethoscope,
  IconCalendarMonth,
  IconShoppingBag,
  IconChevronRight,
  IconTargetArrow,
  IconDroplet,
  IconShieldCheck,
} from "@tabler/icons-react";
import {
  useMeuCronograma,
  CronogramaLoading,
  CronogramaError,
  CronogramaEmpty,
  type Conteudo,
} from "@/components/cronograma-data";
import { BottomSheet } from "@/components/BottomSheet";

export const Route = createFileRoute("/app/cronograma")({
  head: () => ({ meta: [{ title: "Cronograma — Maneapp" }] }),
  component: CronogramaTab,
});

const FAIXA_LABEL: Record<string, string> = {
  "custo-beneficio": "Custo-benef.",
  intermediario: "Intermediário",
  premium: "Premium",
};

const FAIXA_COR: Record<string, { bg: string; cor: string }> = {
  "custo-beneficio": { bg: "rgba(157,181,166,0.12)", cor: "#9DB5A6" },
  intermediario: { bg: "rgba(201,184,150,0.12)", cor: "var(--mane-dourado)" },
  premium: { bg: "rgba(200,154,106,0.12)", cor: "#c89a6a" },
};

type Sheet = "diag" | "semanal" | "produtos" | null;

function CronogramaTab() {
  const q = useMeuCronograma();
  const [sheet, setSheet] = useState<Sheet>(null);

  if (q.isLoading) return <CronogramaLoading />;
  if (q.error) return <CronogramaError onRetry={() => q.refetch()} />;

  const analise = q.data?.analise;
  const conteudo = (q.data?.cronograma?.conteudo ?? {}) as Conteudo;
  const dias = conteudo.cronograma_semanal ?? [];

  if (!analise || analise.status !== "pronto" || dias.length === 0) {
    return <CronogramaEmpty titulo="Seu plano semanal" />;
  }

  const categorias = conteudo.categorias ?? [];
  const legado = conteudo.produtos_recomendados ?? [];
  const nCategorias = categorias.length || legado.length;

  return (
    <div style={{ paddingTop: "8px" }}>
      <p style={eyebrow}>Cronograma</p>
      <h1 style={titulo}>Seu plano.</h1>

      {conteudo.objetivo_principal && (
        <div style={objetivoPill}>
          <IconTargetArrow size={13} stroke={1.8} />
          {conteudo.objetivo_principal}
        </div>
      )}

      <div style={{ marginTop: "4px" }}>
        <SectionBlock
          Icon={IconStethoscope}
          titulo="Diagnóstico"
          sub="Análise do seu cabelo e couro"
          onClick={() => setSheet("diag")}
        />
        <SectionBlock
          Icon={IconCalendarMonth}
          titulo="Cronograma semanal"
          sub={`${dias.length} dias · protocolo completo`}
          onClick={() => setSheet("semanal")}
        />
        {nCategorias > 0 && (
          <SectionBlock
            Icon={IconShoppingBag}
            titulo="Produtos indicados"
            sub={`${nCategorias} ${nCategorias === 1 ? "categoria" : "categorias"} · curado por profissional`}
            onClick={() => setSheet("produtos")}
          />
        )}
      </div>

      {/* Sheet: Diagnóstico */}
      <BottomSheet
        open={sheet === "diag"}
        onClose={() => setSheet(null)}
        eyebrow={<><IconStethoscope size={11} stroke={2} /> Diagnóstico</>}
        titulo="Análise do seu cabelo"
      >
        <DiagChip
          label="Perfil capilar"
          texto={conteudo.perfil_capilar || analise.perfil_capilar}
        />
        <DiagChip
          label="Diagnóstico"
          texto={conteudo.diagnostico || analise.diagnostico}
        />
        <DiagChip label="Solução" texto={conteudo.solucao} />
        <DiagChip label="Objetivo" texto={conteudo.objetivo_principal} ultimo />
      </BottomSheet>

      {/* Sheet: Cronograma semanal */}
      <BottomSheet
        open={sheet === "semanal"}
        onClose={() => setSheet(null)}
        eyebrow={<><IconCalendarMonth size={11} stroke={2} /> Cronograma semanal</>}
        titulo="Seu protocolo completo"
      >
        {dias.map((d, i) => (
          <div key={i}>
            <p style={diaLabel}>{d.dia ?? `Dia ${i + 1}`}</p>
            <div style={diaCard}>
              {(d.tarefas ?? []).map((t, j, arr) => (
                <div
                  key={j}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "10px",
                    padding: "8px 0",
                    borderBottom:
                      j === arr.length - 1
                        ? "none"
                        : "1px solid rgba(255,255,255,0.05)",
                  }}
                >
                  <span style={passoNum}>{j + 1}</span>
                  <div>
                    {t.etapa && (
                      <p
                        style={{
                          fontSize: "13px",
                          fontWeight: 600,
                          color: "var(--mane-bege)",
                        }}
                      >
                        {t.etapa}
                      </p>
                    )}
                    {t.detalhe && (
                      <p
                        style={{
                          fontSize: "11px",
                          color: "var(--mane-texto-sec)",
                          marginTop: "1px",
                        }}
                      >
                        {t.detalhe}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </BottomSheet>

      {/* Sheet: Produtos indicados */}
      <BottomSheet
        open={sheet === "produtos"}
        onClose={() => setSheet(null)}
        eyebrow={<><IconShoppingBag size={11} stroke={2} /> Produtos indicados</>}
        titulo="Sua estante."
      >
        {categorias.map((cat, i) => {
          const Icone = i % 2 === 0 ? IconDroplet : IconShieldCheck;
          return (
            <div key={i}>
              <p style={catLabel}>
                <Icone size={12} stroke={1.8} /> {cat.categoria || "Produtos"}
              </p>
              {cat.texto_explicativo && (
                <p style={justificativa}>{cat.texto_explicativo}</p>
              )}
              <div style={produtoBox}>
                {(cat.produtos_recomendados ?? []).map((p, j, arr) => (
                  <ProdutoLinha
                    key={p.produto_id ?? j}
                    nome={p.nome_produto}
                    sub={p.descricao_produto || p.preco_referencia}
                    faixa={p.faixa_preco}
                    ultimo={j === arr.length - 1}
                  />
                ))}
              </div>
            </div>
          );
        })}

        {categorias.length === 0 &&
          legado.map((p, i) => (
            <div key={i}>
              <p style={catLabel}>{p.tipo || "Recomendados"}</p>
              <div style={produtoBox}>
                {p.premium && (
                  <ProdutoLinha nome={p.premium} faixa="premium" />
                )}
                {p.intermediario && (
                  <ProdutoLinha
                    nome={p.intermediario}
                    faixa="intermediario"
                    sub={p.como_usar}
                    ultimo
                  />
                )}
              </div>
            </div>
          ))}
      </BottomSheet>
    </div>
  );
}

function SectionBlock({
  Icon,
  titulo,
  sub,
  onClick,
}: {
  Icon: React.ComponentType<{ size?: number; stroke?: number }>;
  titulo: string;
  sub: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} style={sectionBlock}>
      <span style={sectionIcon}>
        <Icon size={19} stroke={1.6} />
      </span>
      <span style={{ textAlign: "left" }}>
        <span style={sectionTitulo}>{titulo}</span>
        <span style={sectionSub}>{sub}</span>
      </span>
      <IconChevronRight
        size={18}
        stroke={1.6}
        style={{ marginLeft: "auto", color: "var(--mane-texto-ter)", flexShrink: 0 }}
      />
    </button>
  );
}

function DiagChip({
  label,
  texto,
  ultimo,
}: {
  label: string;
  texto?: string | null;
  ultimo?: boolean;
}) {
  if (!texto) return null;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: "9px",
        padding: "10px 0",
        borderBottom: ultimo ? "none" : "1px solid rgba(255,255,255,0.05)",
      }}
    >
      <span
        style={{
          width: "6px",
          height: "6px",
          borderRadius: "50%",
          background: "var(--mane-verde)",
          border: "1px solid #3c6d50",
          flexShrink: 0,
          marginTop: "5px",
        }}
      />
      <div>
        <p
          style={{
            fontSize: "11px",
            fontWeight: 600,
            color: "var(--mane-texto)",
            marginBottom: "2px",
          }}
        >
          {label}
        </p>
        <p
          style={{
            fontSize: "11px",
            color: "var(--mane-texto-sec)",
            lineHeight: 1.5,
            whiteSpace: "pre-line",
          }}
        >
          {texto}
        </p>
      </div>
    </div>
  );
}

function ProdutoLinha({
  nome,
  sub,
  faixa,
  ultimo,
}: {
  nome?: string;
  sub?: string | null;
  faixa?: string;
  ultimo?: boolean;
}) {
  const cor = faixa ? FAIXA_COR[faixa] : undefined;
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        gap: "10px",
        padding: "8px 0",
        borderBottom: ultimo ? "none" : "1px solid rgba(255,255,255,0.05)",
      }}
    >
      <div>
        <p
          style={{
            fontSize: "13px",
            fontWeight: 600,
            color: "var(--mane-bege)",
          }}
        >
          {nome}
        </p>
        {sub && (
          <p
            style={{
              fontSize: "11px",
              color: "var(--mane-texto-sec)",
              marginTop: "1px",
            }}
          >
            {sub}
          </p>
        )}
      </div>
      {faixa && cor && (
        <span
          style={{
            flexShrink: 0,
            fontSize: "8px",
            fontWeight: 700,
            letterSpacing: ".08em",
            textTransform: "uppercase",
            padding: "2px 7px",
            borderRadius: "5px",
            background: cor.bg,
            color: cor.cor,
            whiteSpace: "nowrap",
          }}
        >
          {FAIXA_LABEL[faixa] ?? faixa}
        </span>
      )}
    </div>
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
const titulo: React.CSSProperties = {
  fontFamily: "var(--mane-font-display)",
  fontSize: "30px",
  fontWeight: 700,
  color: "var(--mane-bege)",
  lineHeight: 1.1,
  marginBottom: "14px",
};
const objetivoPill: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "5px",
  background: "var(--mane-glass)",
  border: "1px solid var(--mane-glass-border)",
  borderRadius: "var(--mane-radius-pill)",
  padding: "4px 11px",
  fontSize: "10px",
  color: "var(--mane-dourado)",
  fontWeight: 500,
  marginBottom: "18px",
};
const sectionBlock: React.CSSProperties = {
  width: "100%",
  background: "var(--mane-glass)",
  border: "1px solid var(--mane-glass-border)",
  borderRadius: "var(--mane-radius-card-lg)",
  padding: "15px 16px",
  marginBottom: "9px",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  gap: "13px",
  transition: "var(--mane-transition)",
};
const sectionIcon: React.CSSProperties = {
  width: "42px",
  height: "42px",
  borderRadius: "var(--mane-radius-icon)",
  background: "var(--mane-glass)",
  border: "1px solid var(--mane-glass-border)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "var(--mane-dourado)",
  flexShrink: 0,
};
const sectionTitulo: React.CSSProperties = {
  display: "block",
  fontSize: "14px",
  fontWeight: 600,
  color: "var(--mane-texto)",
  marginBottom: "2px",
};
const sectionSub: React.CSSProperties = {
  display: "block",
  fontSize: "11px",
  color: "var(--mane-texto-ter)",
};
const diaLabel: React.CSSProperties = {
  fontSize: "9px",
  fontWeight: 700,
  letterSpacing: ".14em",
  color: "var(--mane-dourado)",
  textTransform: "uppercase",
  marginBottom: "7px",
  marginTop: "4px",
};
const diaCard: React.CSSProperties = {
  background: "rgba(255,255,255,0.03)",
  border: "1px solid var(--mane-glass-border)",
  borderRadius: "12px",
  padding: "10px 12px",
  marginBottom: "12px",
};
const passoNum: React.CSSProperties = {
  width: "17px",
  height: "17px",
  borderRadius: "50%",
  background: "var(--mane-glass)",
  border: "1px solid var(--mane-glass-border)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "8px",
  fontWeight: 700,
  color: "var(--mane-dourado)",
  flexShrink: 0,
  marginTop: "1px",
};
const catLabel: React.CSSProperties = {
  fontSize: "9px",
  fontWeight: 700,
  letterSpacing: ".14em",
  color: "var(--mane-dourado)",
  textTransform: "uppercase",
  margin: "14px 0 6px",
  display: "flex",
  alignItems: "center",
  gap: "5px",
};
const justificativa: React.CSSProperties = {
  fontSize: "11px",
  color: "var(--mane-texto-sec)",
  lineHeight: 1.45,
  marginBottom: "8px",
};
const produtoBox: React.CSSProperties = {
  background: "rgba(255,255,255,0.03)",
  border: "1px solid var(--mane-glass-border)",
  borderRadius: "12px",
  padding: "10px 12px",
  marginBottom: "4px",
};
