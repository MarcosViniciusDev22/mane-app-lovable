import { Link, Outlet } from "@tanstack/react-router";
import { Calendar, Home, Sparkles, User } from "lucide-react";
import type { ComponentType } from "react";

type NavItem = {
  to: "/app" | "/app/cronograma" | "/app/produtos" | "/app/perfil";
  label: string;
  icon: ComponentType<{ className?: string }>;
  exact?: boolean;
};

const NAV: NavItem[] = [
  { to: "/app", label: "Hoje", icon: Home, exact: true },
  { to: "/app/cronograma", label: "Cronograma", icon: Calendar },
  { to: "/app/produtos", label: "Produtos", icon: Sparkles },
  { to: "/app/perfil", label: "Perfil", icon: User },
];

export function MobileShell() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background">
      <header className="flex items-center justify-between px-6 pt-6 pb-4">
        <div className="flex items-baseline gap-2">
          <span className="font-serif text-2xl tracking-tight text-primary">Mane</span>
          <span className="font-serif text-2xl tracking-tight text-foreground">app</span>
        </div>
        <span className="h-px w-10 bg-gold/60" aria-hidden />
      </header>

      <main className="flex-1 px-6 pb-28">
        <Outlet />
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-10 mx-auto flex w-full max-w-md items-stretch justify-between border-t border-border/70 bg-background/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur"
        aria-label="Navegação principal"
      >
        {NAV.map(({ to, label, icon: Icon, exact }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact }}
            className="group flex flex-1 flex-col items-center gap-1 py-3 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground transition-colors"
            activeProps={{ className: "text-primary" }}
          >
            <Icon className="h-5 w-5" />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
