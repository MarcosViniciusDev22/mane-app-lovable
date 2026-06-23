import { Outlet, useNavigate, useLocation } from "@tanstack/react-router";
import {
  IconBell,
  IconHome,
  IconHomeFilled,
  IconCalendar,
  IconCalendarFilled,
  IconScissors,
  IconShirt,
  IconUser,
  IconUserFilled,
} from "@tabler/icons-react";
import { useEffect, useState, type ComponentType } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { BottomSheet } from "@/components/BottomSheet";

type IconProps = { size?: number; stroke?: number };

type EmBreve = "corte" | "vestimenta";

export function MobileShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const [checando, setChecando] = useState(true);
  const [emBreve, setEmBreve] = useState<EmBreve | null>(null);

  // Gate de autenticação. O PWA abre direto em /app (start_url); se não há
  // sessão (ex.: app instalado no iOS, que tem storage próprio), manda para o
  // login. Evita a tela quebrada de "não carrega".
  useEffect(() => {
    let ativo = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!ativo) return;
      if (!data.session) {
        navigate({ to: "/entrar" as never });
      } else {
        setChecando(false);
        // O redesign do app é dark-only (Mane Design System v1). Garante o tema
        // escuro para que os componentes shadcn (Dialog, Switch) combinem com o
        // fundo. As telas /app usam cores --mane-* explícitas de qualquer forma.
        document.documentElement.classList.add("dark");
        // Carimbo de atividade (métrica de uso do admin). RLS permite o
        // usuário atualizar a própria linha; falha silenciosa não trava o app.
        supabase
          .from("profiles")
          .update({ last_seen_at: new Date().toISOString() })
          .eq("id", data.session.user.id)
          .then(() => {});
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange(
      (_evento, session) => {
        if (!session) navigate({ to: "/entrar" as never });
      },
    );
    return () => {
      ativo = false;
      sub.subscription.unsubscribe();
    };
  }, [navigate]);

  if (checando) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center"
        style={{ background: "var(--mane-preto-card)" }}
      >
        <Loader2 className="h-7 w-7 animate-spin" style={{ color: "var(--mane-dourado)" }} />
      </div>
    );
  }

  const path = location.pathname;
  const hojeAtivo = path === "/app" || path === "/app/";
  const cronoAtivo = path.startsWith("/app/cronograma");
  const perfilAtivo = path.startsWith("/app/perfil");

  return (
    <div
      className="mx-auto w-full max-w-md"
      style={{
        background: "var(--mane-preto-card)",
        minHeight: "100vh",
        position: "relative",
        overflow: "hidden",
        fontFamily: "var(--mane-font-body)",
      }}
    >
      {/* Glow ambiental verde no canto superior direito */}
      <div
        style={{
          position: "absolute",
          top: "-40px",
          right: "-60px",
          width: "240px",
          height: "240px",
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(31,58,46,0.4), transparent 70%)",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />

      {/* Header */}
      <header
        className="flex items-center justify-between"
        style={{ padding: "18px 20px 4px", position: "relative", zIndex: 1 }}
      >
        <span
          style={{
            fontFamily: "var(--mane-font-display)",
            fontSize: "22px",
            fontWeight: 700,
            color: "var(--mane-bege)",
            letterSpacing: "-0.02em",
          }}
        >
          Mane
        </span>
        <span
          style={{
            width: "30px",
            height: "30px",
            borderRadius: "50%",
            background: "var(--mane-glass)",
            border: "1px solid var(--mane-glass-border)",
            color: "var(--mane-dourado)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <IconBell size={15} stroke={1.6} />
        </span>
      </header>

      {/* Conteúdo das telas */}
      <main
        style={{
          padding: "14px 20px",
          paddingBottom: "100px",
          position: "relative",
          zIndex: 1,
        }}
      >
        <Outlet />
      </main>

      {/* Island Navigation */}
      <nav
        aria-label="Navegação principal"
        style={{
          position: "fixed",
          bottom: "20px",
          left: "16px",
          right: "16px",
          maxWidth: "calc(28rem - 32px)",
          margin: "0 auto",
          height: "60px",
          borderRadius: "var(--mane-radius-pill)",
          background:
            "linear-gradient(180deg, var(--mane-island-bg) 0%, var(--mane-island-bg2) 100%)",
          border: "1px solid var(--mane-island-border)",
          boxShadow: "var(--mane-island-shadow)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "8px 10px",
          zIndex: 50,
        }}
      >
        <Tab
          ativo={hojeAtivo}
          label="Hoje"
          Icon={hojeAtivo ? IconHomeFilled : IconHome}
          onClick={() => navigate({ to: "/app" })}
        />
        <Tab
          ativo={cronoAtivo}
          label="Cronograma"
          Icon={cronoAtivo ? IconCalendarFilled : IconCalendar}
          onClick={() => navigate({ to: "/app/cronograma" })}
        />
        <Tab
          ativo={false}
          emBreve
          label="Corte"
          Icon={IconScissors}
          onClick={() => setEmBreve("corte")}
        />
        <Tab
          ativo={false}
          emBreve
          label="Vestimenta"
          Icon={IconShirt}
          onClick={() => setEmBreve("vestimenta")}
        />
        <Tab
          ativo={perfilAtivo}
          label="Perfil"
          Icon={perfilAtivo ? IconUserFilled : IconUser}
          onClick={() => navigate({ to: "/app/perfil" })}
        />
      </nav>

      {/* Sheets "em breve" */}
      <BottomSheet open={emBreve === "corte"} onClose={() => setEmBreve(null)}>
        <EmBreveConteudo
          Icon={IconScissors}
          titulo="Corte Ideal"
          descricao="Com base no formato do seu rosto e tipo de cabelo, a Mane indica o corte que mais valoriza você."
          itens={[
            "Análise do formato do rosto pelo quiz",
            "Indicação de comprimento, franja e laterais",
            "Referências visuais para mostrar ao barbeiro",
          ]}
        />
      </BottomSheet>
      <BottomSheet
        open={emBreve === "vestimenta"}
        onClose={() => setEmBreve(null)}
      >
        <EmBreveConteudo
          Icon={IconShirt}
          titulo="Vestimenta"
          descricao="Seu perfil físico e estilo de vida guiam combinações que funcionam — do casual ao social."
          itens={[
            "Paleta de cores para seu tom de pele",
            "Cortes de roupa ideais para seu biotipo",
            "Combinações prontas para cada ocasião",
          ]}
        />
      </BottomSheet>
    </div>
  );
}

function Tab({
  ativo,
  emBreve,
  label,
  Icon,
  onClick,
}: {
  ativo: boolean;
  emBreve?: boolean;
  label: string;
  Icon: ComponentType<IconProps>;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      style={{
        flex: ativo ? 1.65 : 1,
        height: "44px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: "var(--mane-radius-pill)",
        background: ativo
          ? "linear-gradient(180deg, var(--mane-active-bg) 0%, var(--mane-active-bg2) 100%)"
          : "transparent",
        border: ativo ? "1px solid var(--mane-active-border)" : "none",
        boxShadow: ativo ? "var(--mane-active-shadow)" : "none",
        color: ativo ? "var(--mane-bege)" : "var(--mane-texto-ter)",
        cursor: "pointer",
        transition: "var(--mane-transition)",
        position: "relative",
        opacity: emBreve ? 0.3 : 1,
      }}
    >
      <Icon size={22} stroke={1.6} />
      {emBreve && (
        <span
          style={{
            position: "absolute",
            top: "7px",
            right: "calc(50% - 16px)",
            width: "5px",
            height: "5px",
            borderRadius: "50%",
            background: "var(--mane-dourado)",
            border: "1.5px solid var(--mane-island-bg2)",
          }}
        />
      )}
    </button>
  );
}

function EmBreveConteudo({
  Icon,
  titulo,
  descricao,
  itens,
}: {
  Icon: ComponentType<IconProps>;
  titulo: string;
  descricao: string;
  itens: string[];
}) {
  return (
    <div style={{ paddingTop: "8px" }}>
      <div
        style={{
          width: "50px",
          height: "50px",
          borderRadius: "16px",
          background: "var(--mane-glass)",
          border: "1px solid var(--mane-glass-border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--mane-dourado)",
          margin: "0 auto 12px",
        }}
      >
        <Icon size={24} stroke={1.6} />
      </div>
      <div style={{ textAlign: "center" }}>
        <span
          style={{
            display: "inline-block",
            background: "rgba(201,184,150,0.1)",
            border: "1px solid rgba(201,184,150,0.2)",
            borderRadius: "6px",
            fontSize: "9px",
            fontWeight: 700,
            letterSpacing: ".1em",
            color: "var(--mane-dourado)",
            textTransform: "uppercase",
            padding: "3px 10px",
            marginBottom: "10px",
          }}
        >
          Em breve
        </span>
        <h2
          style={{
            fontFamily: "var(--mane-font-display)",
            fontSize: "22px",
            fontWeight: 700,
            color: "var(--mane-bege)",
            marginBottom: "8px",
          }}
        >
          {titulo}
        </h2>
        <p
          style={{
            fontSize: "12px",
            color: "var(--mane-texto-sec)",
            lineHeight: 1.5,
            marginBottom: "16px",
            padding: "0 8px",
          }}
        >
          {descricao}
        </p>
      </div>
      <div style={{ marginBottom: "8px" }}>
        {itens.map((item, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "9px",
              padding: "11px 0",
              borderBottom: "1px solid rgba(255,255,255,0.05)",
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
              }}
            />
            <span style={{ fontSize: "12px", color: "var(--mane-texto)" }}>
              {item}
            </span>
          </div>
        ))}
      </div>
      <button
        type="button"
        style={{
          width: "100%",
          background: "var(--mane-verde)",
          border: "none",
          borderRadius: "14px",
          padding: "14px",
          fontFamily: "var(--mane-font-body)",
          fontSize: "14px",
          fontWeight: 600,
          color: "var(--mane-bege)",
          cursor: "pointer",
          marginTop: "8px",
        }}
      >
        Continuar com Mane para desbloquear
      </button>
    </div>
  );
}
