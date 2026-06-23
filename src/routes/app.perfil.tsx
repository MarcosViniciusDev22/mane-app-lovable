import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  IconEdit,
  IconShieldLock,
  IconTrendingUp,
  IconDeviceMobileDown,
  IconBrandWhatsapp,
  IconRotateClockwise,
  IconLogout,
  IconVolume,
  IconCamera,
  IconShare2,
  IconPlus,
  IconChevronRight,
} from "@tabler/icons-react";
import { supabase } from "@/integrations/supabase/client";
import { garantirNovaJornada } from "@/lib/jornada.functions";
import { somLigado, setSomLigado } from "@/lib/sounds";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { EvolucaoSheet } from "@/components/EvolucaoSheet";

export const Route = createFileRoute("/app/perfil")({
  head: () => ({ meta: [{ title: "Perfil — Maneapp" }] }),
  component: PerfilTab,
});

// WhatsApp Business (formato internacional, só dígitos): 55 + DDD + número.
const WHATSAPP = "5531988490906";

// Reduz a imagem para ~256px antes de salvar (evita estourar o localStorage).
function redimensionar(file: File, max = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const escala = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.round(img.width * escala);
        const h = Math.round(img.height * escala);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("sem contexto"));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function PerfilTab() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const novaJornada = useServerFn(garantirNovaJornada);
  const [refazendo, setRefazendo] = useState(false);
  const [confirmarRefazer, setConfirmarRefazer] = useState(false);
  const [evolucao, setEvolucao] = useState(false);
  const [nome, setNome] = useState("Usuário");
  const [email, setEmail] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [som, setSom] = useState(true);
  const [editando, setEditando] = useState(false);
  const [rascunho, setRascunho] = useState("");
  const [salvando, setSalvando] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSom(somLigado());
    try {
      const a = localStorage.getItem("maneapp:avatar");
      if (a) setAvatar(a);
    } catch {
      // ignora
    }
    (async () => {
      const { data } = await supabase.auth.getUser();
      const u = data.user;
      if (!u) return;
      setUserId(u.id);
      const { data: p } = await supabase
        .from("profiles")
        .select("nome, email")
        .eq("id", u.id)
        .maybeSingle();
      if (p?.nome) setNome(p.nome);
      setEmail(p?.email ?? u.email ?? "");
    })();
  }, []);

  function alternarSom(v: boolean) {
    setSom(v);
    setSomLigado(v);
  }

  async function escolherFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await redimensionar(file);
      setAvatar(dataUrl);
      localStorage.setItem("maneapp:avatar", dataUrl);
    } catch {
      // ignora
    }
  }

  async function sair() {
    await supabase.auth.signOut();
    try {
      localStorage.removeItem("maneapp:avatar");
    } catch {
      // ignora
    }
    navigate({ to: "/entrar" as never });
  }

  async function refazer() {
    setRefazendo(true);
    try {
      // Apaga o cronograma anterior e abre uma nova jornada (volta ao funil).
      await novaJornada();
      queryClient.removeQueries({ queryKey: ["minha-analise"] });
      queryClient.removeQueries({ queryKey: ["meu-cronograma"] });
      navigate({ to: "/pagamento" });
    } catch {
      setRefazendo(false);
      setConfirmarRefazer(false);
    }
  }

  async function salvarNome() {
    const novo = rascunho.trim();
    if (!novo) return;
    setSalvando(true);
    if (userId) {
      await supabase.from("profiles").update({ nome: novo }).eq("id", userId);
    }
    setNome(novo);
    setSalvando(false);
    setEditando(false);
  }

  const iniciais =
    nome
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase())
      .join("") || "U";

  return (
    <div style={{ paddingTop: "4px" }}>
      <p style={eyebrow}>Perfil</p>
      <h1 style={titulo}>Sua conta.</h1>

      {/* Avatar + nome */}
      <div style={{ textAlign: "center", marginTop: "10px" }}>
        <div style={{ position: "relative", display: "inline-block" }}>
          <div style={avatarBox}>
            {avatar ? (
              <img
                src={avatar}
                alt={nome}
                style={{
                  width: "100%",
                  height: "100%",
                  borderRadius: "50%",
                  objectFit: "cover",
                }}
              />
            ) : (
              iniciais
            )}
          </div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="Alterar foto"
            style={avatarCam}
          >
            <IconCamera size={13} stroke={1.8} />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            style={{ display: "none" }}
            onChange={escolherFoto}
          />
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "7px",
            marginTop: "10px",
          }}
        >
          <span style={nomeStyle}>{nome}</span>
          <button
            type="button"
            onClick={() => {
              setRascunho(nome === "Usuário" ? "" : nome);
              setEditando(true);
            }}
            aria-label="Editar nome"
            style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}
          >
            <IconEdit size={15} stroke={1.6} style={{ color: "var(--mane-texto-ter)" }} />
          </button>
        </div>
        <p style={subConta}>{email || "Protocolo ativo"}</p>
      </div>

      {/* Rows */}
      <div style={rowsCard}>
        {/* Refazer cronograma */}
        <Dialog open={confirmarRefazer} onOpenChange={setConfirmarRefazer}>
          <DialogTrigger asChild>
            <button type="button" style={rowBtn}>
              <Row
                Icon={IconRotateClockwise}
                titulo="Refazer meu cronograma"
                sub="Atualizar seu perfil capilar"
              />
            </button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Refazer cronograma</DialogTitle>
              <DialogDescription>
                Isso apaga seu cronograma atual e começa um novo diagnóstico (com
                novo pagamento). Suas respostas e foto serão refeitas. Quer
                continuar?
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button onClick={refazer} disabled={refazendo}>
                {refazendo ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Preparando…
                  </>
                ) : (
                  "Refazer cronograma"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Minha evolução */}
        <button type="button" style={rowBtn} onClick={() => setEvolucao(true)}>
          <Row
            Icon={IconTrendingUp}
            titulo="Minha evolução"
            sub="Ver sua linha do tempo"
          />
        </button>

        {/* Privacidade */}
        <Dialog>
          <DialogTrigger asChild>
            <button type="button" style={rowBtn}>
              <Row
                Icon={IconShieldLock}
                titulo="Privacidade e dados"
                sub="LGPD · fotos excluídas após análise"
              />
            </button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Privacidade e dados</DialogTitle>
              <DialogDescription>
                Suas fotos são usadas apenas para gerar sua análise e são
                excluídas logo em seguida — não ficam armazenadas. Seus dados
                seguem a LGPD.
              </DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>

        {/* Som */}
        <div style={{ ...row, cursor: "default" }}>
          <span style={rowIcon}>
            <IconVolume size={17} stroke={1.6} />
          </span>
          <span style={{ flex: 1 }}>
            <span style={rowTitulo}>Som do questionário</span>
            <span style={rowSub}>Efeitos sonoros ao responder</span>
          </span>
          <Switch checked={som} onCheckedChange={alternarSom} />
        </div>

        {/* Como instalar */}
        <Dialog>
          <DialogTrigger asChild>
            <button type="button" style={rowBtn}>
              <Row
                Icon={IconDeviceMobileDown}
                titulo="Como instalar o app"
                sub="Adicione à tela inicial"
              />
            </button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Instalar o Maneapp</DialogTitle>
              <DialogDescription>
                Adicione à tela inicial para abrir como um app, sem o navegador.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 text-sm text-foreground">
              <div>
                <p className="font-semibold">iPhone (Safari)</p>
                <p className="mt-1 flex items-center gap-1.5 text-muted-foreground">
                  Toque em <IconShare2 className="inline h-4 w-4" /> Compartilhar →
                  "Adicionar à Tela de Início".
                </p>
              </div>
              <div>
                <p className="font-semibold">Android (Chrome)</p>
                <p className="mt-1 flex items-center gap-1.5 text-muted-foreground">
                  Toque no menu ⋮ → <IconPlus className="inline h-4 w-4" />{" "}
                  "Instalar app" (ou "Adicionar à tela inicial").
                </p>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Suporte */}
        <a
          href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(
            "Olá! Vim pelo Maneapp.",
          )}`}
          target="_blank"
          rel="noreferrer"
          style={rowBtn}
        >
          <Row
            Icon={IconBrandWhatsapp}
            titulo="Suporte"
            sub="Fale com a gente"
          />
        </a>

        {/* Sair */}
        <button type="button" onClick={sair} style={rowBtn}>
          <Row Icon={IconLogout} titulo="Sair" sub="Encerrar a sessão" ultimo />
        </button>
      </div>

      {/* Editar nome */}
      <Dialog open={editando} onOpenChange={setEditando}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Seu nome</DialogTitle>
          </DialogHeader>
          <Input
            value={rascunho}
            onChange={(e) => setRascunho(e.target.value)}
            placeholder="Como você quer ser chamado"
            maxLength={120}
            autoFocus
          />
          <DialogFooter>
            <Button onClick={salvarNome} disabled={salvando || !rascunho.trim()}>
              {salvando ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Sheet "Sua linha do tempo" */}
      <EvolucaoSheet open={evolucao} onClose={() => setEvolucao(false)} />
    </div>
  );
}

function Row({
  Icon,
  titulo,
  sub,
  ultimo,
}: {
  Icon: React.ComponentType<{ size?: number; stroke?: number }>;
  titulo: string;
  sub: string;
  ultimo?: boolean;
}) {
  return (
    <div style={{ ...row, borderBottom: ultimo ? "none" : row.borderBottom }}>
      <span style={rowIcon}>
        <Icon size={17} stroke={1.6} />
      </span>
      <span style={{ flex: 1, textAlign: "left" }}>
        <span style={rowTitulo}>{titulo}</span>
        <span style={rowSub}>{sub}</span>
      </span>
      <IconChevronRight
        size={17}
        stroke={1.6}
        style={{ color: "var(--mane-texto-ter)", flexShrink: 0 }}
      />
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
};
const avatarBox: React.CSSProperties = {
  width: "60px",
  height: "60px",
  borderRadius: "50%",
  background: "var(--mane-glass)",
  border: "2px solid var(--mane-glass-border)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontFamily: "var(--mane-font-display)",
  fontSize: "22px",
  fontWeight: 700,
  color: "var(--mane-dourado)",
  margin: "4px auto 0",
};
const avatarCam: React.CSSProperties = {
  position: "absolute",
  bottom: "-2px",
  right: "-2px",
  width: "24px",
  height: "24px",
  borderRadius: "50%",
  background: "var(--mane-verde)",
  border: "2px solid var(--mane-preto-card)",
  color: "var(--mane-bege)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
};
const nomeStyle: React.CSSProperties = {
  fontFamily: "var(--mane-font-display)",
  fontSize: "20px",
  fontWeight: 700,
  color: "var(--mane-bege)",
};
const subConta: React.CSSProperties = {
  fontSize: "11px",
  color: "var(--mane-texto-ter)",
  marginTop: "2px",
  marginBottom: "20px",
};
const rowsCard: React.CSSProperties = {
  background: "var(--mane-glass)",
  border: "1px solid var(--mane-glass-border)",
  borderRadius: "var(--mane-radius-card)",
  overflow: "hidden",
};
const rowBtn: React.CSSProperties = {
  display: "block",
  width: "100%",
  background: "none",
  border: "none",
  padding: 0,
  cursor: "pointer",
};
const row: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "12px 16px",
  borderBottom: "1px solid rgba(255,255,255,0.05)",
};
const rowIcon: React.CSSProperties = {
  width: "32px",
  height: "32px",
  borderRadius: "10px",
  background: "var(--mane-glass)",
  border: "1px solid var(--mane-glass-border)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "var(--mane-dourado)",
  flexShrink: 0,
};
const rowTitulo: React.CSSProperties = {
  display: "block",
  fontSize: "13px",
  fontWeight: 500,
  color: "var(--mane-texto)",
};
const rowSub: React.CSSProperties = {
  display: "block",
  fontSize: "10px",
  color: "var(--mane-texto-ter)",
  marginTop: "1px",
};
