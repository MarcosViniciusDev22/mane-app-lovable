import { useEffect, type ReactNode } from "react";

// Bottom sheet de vidro que sobe de baixo (animação slideUp).
// Visual do Mane Design System v1. Sem dependências externas: o overlay
// fecha ao clicar fora, Esc fecha, e o body trava o scroll enquanto aberto.
export function BottomSheet({
  open,
  onClose,
  eyebrow,
  titulo,
  children,
}: {
  open: boolean;
  onClose: () => void;
  eyebrow?: ReactNode;
  titulo?: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.74)",
        display: "flex",
        alignItems: "flex-end",
        zIndex: 100,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "rgba(18,18,16,0.98)",
          borderTop: "1px solid var(--mane-glass-border)",
          borderRadius: "24px 24px 0 0",
          width: "100%",
          maxWidth: "28rem",
          margin: "0 auto",
          maxHeight: "86%",
          padding: "0 18px 28px",
          overflowY: "auto",
          position: "relative",
          animation: "slideUp 0.28s cubic-bezier(.4,0,.2,1)",
        }}
      >
        {/* Handle */}
        <div
          style={{
            width: "36px",
            height: "4px",
            background: "rgba(255,255,255,0.15)",
            borderRadius: "2px",
            margin: "12px auto 18px",
          }}
        />
        {/* Close */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          style={{
            position: "absolute",
            top: "14px",
            right: "16px",
            background: "rgba(255,255,255,0.06)",
            border: "none",
            borderRadius: "50%",
            width: "26px",
            height: "26px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: "rotate(45deg)",
            color: "#888",
            fontSize: "18px",
            lineHeight: 1,
          }}
        >
          +
        </button>

        {eyebrow && (
          <p
            style={{
              fontSize: "9px",
              fontWeight: 700,
              letterSpacing: ".14em",
              color: "var(--mane-dourado)",
              textTransform: "uppercase",
              marginBottom: "4px",
              display: "flex",
              alignItems: "center",
              gap: "4px",
            }}
          >
            {eyebrow}
          </p>
        )}
        {titulo && (
          <h2
            style={{
              fontFamily: "var(--mane-font-display)",
              fontSize: "21px",
              fontWeight: 700,
              color: "var(--mane-bege)",
              marginBottom: "14px",
              lineHeight: 1.15,
            }}
          >
            {titulo}
          </h2>
        )}

        {children}
      </div>
    </div>
  );
}
