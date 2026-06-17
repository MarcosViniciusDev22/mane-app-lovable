import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Pencil,
  Moon,
  Download,
  MessageCircle,
  ChevronRight,
  Share,
  Plus,
  LogOut,
  RotateCcw,
  Loader2,
  Volume2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { garantirNovaJornada } from "@/lib/jornada.functions";
import { somLigado, setSomLigado } from "@/lib/sounds";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
  const [nome, setNome] = useState("Usuário");
  const [email, setEmail] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [escuro, setEscuro] = useState(false);
  const [som, setSom] = useState(true);
  const [editando, setEditando] = useState(false);
  const [rascunho, setRascunho] = useState("");
  const [salvando, setSalvando] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setEscuro(document.documentElement.classList.contains("dark"));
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

  function alternarTema(v: boolean) {
    setEscuro(v);
    document.documentElement.classList.toggle("dark", v);
    try {
      localStorage.setItem("maneapp:tema", v ? "escuro" : "claro");
    } catch {
      // ignora
    }
  }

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
    <div className="space-y-7 pt-2">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Perfil</p>

      {/* Avatar + nome */}
      <div className="flex flex-col items-center">
        <div className="relative">
          <Avatar className="h-24 w-24 border border-border">
            {avatar && <AvatarImage src={avatar} alt={nome} />}
            <AvatarFallback className="bg-muted text-2xl font-semibold text-foreground">
              {iniciais}
            </AvatarFallback>
          </Avatar>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="absolute -bottom-1 -right-1 rounded-full bg-primary p-2 text-primary-foreground shadow-md"
            aria-label="Alterar foto"
          >
            <Camera className="h-4 w-4" />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={escolherFoto}
          />
        </div>

        <div className="mt-4 flex items-center gap-2">
          <span className="font-serif text-2xl text-foreground">{nome}</span>
          <button
            type="button"
            onClick={() => {
              setRascunho(nome === "Usuário" ? "" : nome);
              setEditando(true);
            }}
            aria-label="Editar nome"
          >
            <Pencil className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>
        {email && (
          <span className="mt-1 text-sm text-muted-foreground">{email}</span>
        )}
      </div>

      {/* Opções */}
      <div className="space-y-2">
        {/* Tema */}
        <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3.5">
          <div className="flex items-center gap-3">
            <Moon className="h-5 w-5 text-primary" />
            <span className="text-sm font-medium text-foreground">
              Tema escuro
            </span>
          </div>
          <Switch checked={escuro} onCheckedChange={alternarTema} />
        </div>

        {/* Som do questionário */}
        <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3.5">
          <div className="flex items-center gap-3">
            <Volume2 className="h-5 w-5 text-primary" />
            <span className="text-sm font-medium text-foreground">
              Som do questionário
            </span>
          </div>
          <Switch checked={som} onCheckedChange={alternarSom} />
        </div>

        {/* Como instalar */}
        <Dialog>
          <DialogTrigger asChild>
            <button type="button" className="w-full">
              <Linha icon={Download} label="Como instalar o app" />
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
                  Toque em <Share className="inline h-4 w-4" /> Compartilhar →
                  "Adicionar à Tela de Início".
                </p>
              </div>
              <div>
                <p className="font-semibold">Android (Chrome)</p>
                <p className="mt-1 flex items-center gap-1.5 text-muted-foreground">
                  Toque no menu ⋮ → <Plus className="inline h-4 w-4" />{" "}
                  "Instalar app" (ou "Adicionar à tela inicial").
                </p>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Contato */}
        <a
          href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(
            "Olá! Vim pelo Maneapp.",
          )}`}
          target="_blank"
          rel="noreferrer"
          className="block"
        >
          <Linha icon={MessageCircle} label="Falar no WhatsApp" />
        </a>

        {/* Refazer cronograma */}
        <Dialog open={confirmarRefazer} onOpenChange={setConfirmarRefazer}>
          <DialogTrigger asChild>
            <button type="button" className="w-full">
              <Linha icon={RotateCcw} label="Refazer meu cronograma" />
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

        {/* Sair da conta */}
        <button type="button" onClick={sair} className="w-full">
          <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3.5 transition-colors active:bg-muted/60">
            <div className="flex items-center gap-3">
              <LogOut className="h-5 w-5 text-primary" />
              <span className="text-sm font-medium text-foreground">Sair</span>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </div>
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
            <Button
              onClick={salvarNome}
              disabled={salvando || !rascunho.trim()}
            >
              {salvando ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Linha({
  icon: Icon,
  label,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3.5 transition-colors active:bg-muted/60">
      <div className="flex items-center gap-3">
        <Icon className="h-5 w-5 text-primary" />
        <span className="text-sm font-medium text-foreground">{label}</span>
      </div>
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </div>
  );
}
