import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  IconPhoto,
  IconPlus,
  IconTrash,
  IconLoader2,
  IconTrendingUp,
} from "@tabler/icons-react";
import { BottomSheet } from "@/components/BottomSheet";
import { processarImagem } from "@/lib/foto-store";
import {
  listarFotosEvolucao,
  registrarFotoEvolucao,
  excluirFotoEvolucao,
} from "@/lib/evolucao.functions";

type Foto = {
  id: string;
  url: string | null;
  angulo: string | null;
  created_at: string;
};

// Sheet "Sua linha do tempo" — acompanhamento de evolução com fotos reais.
// Compartilhado entre a barra do Hoje e a linha "Minha evolução" do Perfil.
export function EvolucaoSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const registrar = useServerFn(registrarFotoEvolucao);
  const excluir = useServerFn(excluirFotoEvolucao);
  const fileRef = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["fotos-evolucao"],
    queryFn: () => listarFotosEvolucao(),
    enabled: open, // só busca quando o sheet abre
  });

  const fotos = (q.data?.fotos ?? []) as Foto[];
  const stats = q.data?.stats ?? { registros: 0, dias: 0, sequencia: 0 };
  const primeira = fotos[fotos.length - 1]; // mais antiga
  const atual = fotos[0]; // mais recente

  async function escolherFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErro(null);
    setEnviando(true);
    try {
      const base64 = await processarImagem(file);
      await registrar({ data: { fotoBase64: base64 } });
      await queryClient.invalidateQueries({ queryKey: ["fotos-evolucao"] });
    } catch {
      setErro("Não conseguimos salvar a foto agora. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  async function remover(id: string) {
    try {
      await excluir({ data: { id } });
      await queryClient.invalidateQueries({ queryKey: ["fotos-evolucao"] });
    } catch {
      setErro("Não conseguimos excluir a foto agora.");
    }
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      eyebrow={
        <>
          <IconTrendingUp size={11} stroke={2} /> Evolução
        </>
      }
      titulo="Sua linha do tempo"
    >
      {/* Compare início × agora */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "14px" }}>
        <FotoSlot label="Início" url={primeira?.url ?? null} />
        <FotoSlot label="Agora" url={atual?.url ?? null} atual />
      </div>

      {/* Stats */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "14px" }}>
        <StatCard valor={String(stats.dias)} label="Dias" />
        <StatCard valor={String(stats.registros)} label="Registros" />
        <StatCard valor={String(stats.sequencia)} label="Sequência" />
      </div>

      {/* Adicionar registro */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={escolherFoto}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={enviando}
        style={{
          width: "100%",
          background: "var(--mane-verde)",
          border: "none",
          borderRadius: "14px",
          padding: "13px",
          fontFamily: "var(--mane-font-body)",
          fontSize: "14px",
          fontWeight: 600,
          color: "var(--mane-bege)",
          cursor: enviando ? "default" : "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "7px",
          opacity: enviando ? 0.7 : 1,
        }}
      >
        {enviando ? (
          <>
            <IconLoader2 size={16} className="animate-spin" /> Enviando…
          </>
        ) : (
          <>
            <IconPlus size={16} stroke={2} /> Registrar foto de hoje
          </>
        )}
      </button>

      {erro && (
        <p
          style={{
            fontSize: "11px",
            color: "#e08a8a",
            textAlign: "center",
            marginTop: "8px",
          }}
        >
          {erro}
        </p>
      )}

      {/* Lista de registros */}
      {q.isLoading ? (
        <div style={{ textAlign: "center", padding: "20px 0" }}>
          <IconLoader2
            size={20}
            className="animate-spin"
            style={{ color: "var(--mane-dourado)" }}
          />
        </div>
      ) : fotos.length === 0 ? (
        <p
          style={{
            fontSize: "12px",
            color: "var(--mane-texto-sec)",
            lineHeight: 1.55,
            textAlign: "center",
            padding: "16px 8px 4px",
          }}
        >
          Você ainda não tem registros. Registre sua primeira foto para a Mane
          começar a comparar sua evolução ao longo do tempo.
        </p>
      ) : (
        <div style={{ marginTop: "16px" }}>
          {fotos.map((f, i) => (
            <div
              key={f.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "11px",
                padding: "10px 0",
                borderBottom:
                  i === fotos.length - 1
                    ? "none"
                    : "1px solid rgba(255,255,255,0.05)",
              }}
            >
              <div style={thumb}>
                {f.url ? (
                  <img
                    src={f.url}
                    alt="registro"
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                ) : (
                  <IconPhoto
                    size={18}
                    stroke={1.4}
                    style={{ color: "var(--mane-texto-ter)" }}
                  />
                )}
              </div>
              <div style={{ flex: 1 }}>
                <p
                  style={{
                    fontSize: "13px",
                    fontWeight: 600,
                    color: "var(--mane-bege)",
                  }}
                >
                  Registro {fotos.length - i}
                </p>
                <p
                  style={{
                    fontSize: "11px",
                    color: "var(--mane-texto-ter)",
                    marginTop: "1px",
                  }}
                >
                  {formatarData(f.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => remover(f.id)}
                aria-label="Excluir registro"
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--mane-texto-ter)",
                  padding: "4px",
                }}
              >
                <IconTrash size={16} stroke={1.6} />
              </button>
            </div>
          ))}
        </div>
      )}
    </BottomSheet>
  );
}

function formatarData(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
    });
  } catch {
    return "";
  }
}

function FotoSlot({
  label,
  url,
  atual,
}: {
  label: string;
  url: string | null;
  atual?: boolean;
}) {
  return (
    <div
      style={{
        flex: 1,
        borderRadius: "14px",
        overflow: "hidden",
        position: "relative",
        aspectRatio: "3/4",
        border: "1px solid var(--mane-glass-border)",
        background: atual
          ? "linear-gradient(160deg, #22302a, #16201b)"
          : "linear-gradient(160deg, #1a1a18, #141412)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {url ? (
        <img
          src={url}
          alt={label}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        <IconPhoto size={22} stroke={1.4} style={{ color: "var(--mane-texto-ter)" }} />
      )}
      <span
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          background: "linear-gradient(transparent, rgba(0,0,0,.85))",
          padding: "18px 10px 8px",
          fontSize: "12px",
          fontWeight: 600,
          color: "var(--mane-bege)",
        }}
      >
        {label}
      </span>
    </div>
  );
}

function StatCard({ valor, label }: { valor: string; label: string }) {
  return (
    <div
      style={{
        flex: 1,
        background: "var(--mane-glass)",
        border: "1px solid var(--mane-glass-border)",
        borderRadius: "12px",
        padding: "11px",
        textAlign: "center",
      }}
    >
      <div
        style={{
          fontFamily: "var(--mane-font-display)",
          fontSize: "20px",
          fontWeight: 700,
          color: "var(--mane-dourado)",
          marginBottom: "1px",
        }}
      >
        {valor}
      </div>
      <div
        style={{
          fontSize: "9px",
          color: "var(--mane-texto-ter)",
          textTransform: "uppercase",
          letterSpacing: ".06em",
        }}
      >
        {label}
      </div>
    </div>
  );
}

const thumb: React.CSSProperties = {
  width: "44px",
  height: "54px",
  borderRadius: "8px",
  overflow: "hidden",
  flexShrink: 0,
  background: "linear-gradient(160deg, #22302a, #16201b)",
  border: "1px solid var(--mane-glass-border)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};
