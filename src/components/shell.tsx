"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  Clock3,
  Home,
  LayoutList,
  MoreHorizontal,
  MessageSquare,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "./ui/button";
import { MobileLayoutContext } from "./use-mobile-layout";
import { LinkProgress } from "./link-progress";
import { NoticeBell } from "./notice-bell";
import { LiveMessageBanner } from "./live-message-banner";
import { useDisplayMode } from "./display-mode";
import { RouteArrival } from "./route-arrival";
import { isSectionActive } from "@/lib/schedule-list";
const navigation = [
  { href: "/inicio", label: "Inicio", icon: Home },
  { href: "/cronograma", label: "Cronograma", icon: LayoutList },
  { href: "/calendario", label: "Calendario", icon: CalendarDays },
  { href: "/personas", label: "Personas y equipos", icon: Users },
  { href: "/confirmaciones", label: "Confirmaciones", icon: ShieldCheck },
  { href: "/feedback", label: "Mi feedback", icon: MessageSquare },
  { href: "/configuracion", label: "Configuración", icon: Settings },
];
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { mobile, desktop } = useDisplayMode();
  const active = (href: string) =>
    isSectionActive(path, href) ? ("page" as const) : undefined;
  const authPage = [
    "/ingresar",
    "/registro",
    "/recuperar",
    "/actualizar-clave",
  ].includes(path);
  if (authPage)
    return (
      <div className="shell auth-shell">
        <a className="skip-link" href="#contenido">
          Saltar al contenido
        </a>
        <header className="auth-header">
          <Link
            href="/"
            className="logo"
            aria-label="Crono US · agenda pública"
          >
            <span className="brand-mark">
              <Clock3 size={24} strokeWidth={1.5} aria-hidden="true" />
            </span>
            <span>
              Crono US<small>Unidos para Servir</small>
            </span>
          </Link>
        </header>
        <main id="contenido" className="auth-main">
          {children}
        </main>
      </div>
    );
  return (
    <div
      className="shell"
      data-preview={desktop && mobile ? "mobile" : "desktop"}
    >
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      <aside className="sidebar">
        <Link href="/" className="logo">
          <span className="brand-mark">
            <Clock3 size={24} strokeWidth={1.5} />
          </span>
          <span>
            Crono US<small>Unidos para Servir</small>
          </span>
        </Link>
        <nav aria-label="Navegación principal">
          {navigation.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={active(href)}>
              <Icon size={20} strokeWidth={1.5} />
              {label}
              <LinkProgress />
            </Link>
          ))}
        </nav>
        <div className="sidebar-footer">
          <ShieldCheck size={20} strokeWidth={1.5} />
          <p>
            Un mismo plan.
            <br />
            Cada equipo en su lugar.
          </p>
          <Link href="/">Ver agenda pública</Link>
        </div>
      </aside>
      <header className="topbar">
        <Link href="/" className="logo">
          <span className="brand-mark">
            <Clock3 size={24} strokeWidth={1.5} />
          </span>
          <span>Crono US</span>
        </Link>
        <span className="muted">Unidos para Servir</span>
        <div className="topbar-actions">
          <NoticeBell />
          <Button asChild variant="outline">
            <Link href="/inicio">Mi espacio</Link>
          </Button>
        </div>
      </header>
      <RouteArrival />
      <main id="contenido" className="main">
        <LiveMessageBanner />
        <MobileLayoutContext.Provider value={!desktop || mobile}>
          {children}
        </MobileLayoutContext.Provider>
      </main>
      <nav className="bottom-nav" aria-label="Navegación móvil">
        {[
          ...navigation.slice(0, 3),
          { href: "/mas", label: "Más", icon: MoreHorizontal },
        ].map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={active(href)}>
            <Icon size={20} strokeWidth={1.5} />
            {label}
            <LinkProgress />
          </Link>
        ))}
      </nav>
    </div>
  );
}
