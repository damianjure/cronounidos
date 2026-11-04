"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  CalendarX,
  ClipboardList,
  Clock3,
  Home,
  Inbox,
  LayoutList,
  MoreHorizontal,
  MessageSquare,
  Music2,
  Settings,
  ShieldCheck,
  Users,
  Radio,
  CalendarClock,
  CheckCheck,
  ListMusic,
} from "lucide-react";
import { Button } from "./ui/button";
import { MobileLayoutContext } from "./use-mobile-layout";
import { LinkProgress } from "./link-progress";
import { NoticeBell } from "./notice-bell";
import { LiveMessageBanner } from "./live-message-banner";
import { useDisplayMode } from "./display-mode";
import { RouteArrival } from "./route-arrival";
import { MenuDismiss } from "./menu-dismiss";
import { isSectionActive } from "@/lib/schedule-list";
import { navigationFor, type NavKey } from "@/lib/nav";
import { useNavContext } from "./use-nav-context";
const icons: Record<NavKey, typeof Home> = {
  inicio: Home,
  miArea: ClipboardList,
  enVivo: Radio,
  proxima: CalendarClock,
  cronograma: LayoutList,
  calendario: CalendarDays,
  personas: Users,
  confirmaciones: CheckCheck,
  canciones: Music2,
  repertorio: ListMusic,
  pedidos: Inbox,
  disponibilidad: CalendarX,
  feedback: MessageSquare,
  administracion: ShieldCheck,
  configuracion: Settings,
};
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { mobile, desktop } = useDisplayMode();
  // U2: the sidebar lists every authorized option (no «Más»); the bottom bar
  // keeps three and sends the rest to «Más».
  const navState = useNavContext(path);
  const navigation = navigationFor(navState.context, navState.access);
  const active = (href: string) =>
    isSectionActive(path, href) ? ("page" as const) : undefined;
  const authPage = [
    "/ingresar",
    "/registro",
    "/recuperar",
    "/actualizar-clave",
    // After signing out the internal menu has nothing to offer.
    "/salida",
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
              <Clock3 size={25} aria-hidden="true" />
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
  if (
    navigation.access === "anonymous" ||
    navigation.access === "pending" ||
    navigation.access === "loading"
  )
    return (
      <div
        className="shell guest-shell"
        data-preview={desktop && mobile ? "mobile" : "desktop"}
      >
        <a className="skip-link" href="#contenido">
          Saltar al contenido
        </a>
        <header className="topbar">
          <Link href="/" className="logo" aria-label="Crono US · agenda pública">
            <span className="brand-mark">
              <Clock3 size={23} aria-hidden="true" />
            </span>
            <span>Crono US</span>
          </Link>
          {(navigation.access === "anonymous" ||
            navigation.access === "loading") && (
            <Button asChild variant="outline">
              <Link href="/ingresar">
                Ingresar
                <LinkProgress />
              </Link>
            </Button>
          )}
        </header>
        <RouteArrival />
        <main id="contenido" className="main">
          <MobileLayoutContext.Provider value={!desktop || mobile}>
            {children}
          </MobileLayoutContext.Provider>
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
            <Clock3 size={25} />
          </span>
          <span>
            Crono US<small>Unidos para Servir</small>
          </span>
        </Link>
        <nav aria-label="Navegación principal">
          {navigation.all.map(({ key, href, label }) => {
            const Icon = icons[key];
            return (
              <Link key={href} href={href} aria-current={active(href)}>
                <Icon size={20} />
                {label}
                <LinkProgress />
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-footer">
          <Link href="/">Ver agenda pública</Link>
        </div>
      </aside>
      <header className="topbar">
        <Link href="/" className="logo">
          <span className="brand-mark">
            <Clock3 size={23} />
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
      <MenuDismiss />
      <main id="contenido" className="main">
        <LiveMessageBanner />
        <MobileLayoutContext.Provider value={!desktop || mobile}>
          {children}
        </MobileLayoutContext.Provider>
      </main>
      <nav className="bottom-nav" aria-label="Navegación móvil">
        {[
          ...navigation.primary.map((entry) => ({
            ...entry,
            // The bottom bar has no room for two-line labels.
            label: entry.key === "personas" ? "Personas" : entry.label,
            icon: icons[entry.key],
          })),
          { href: "/mas", label: "Más", icon: MoreHorizontal },
        ].map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={active(href)}>
            <Icon size={22} />
            {label}
            <LinkProgress />
          </Link>
        ))}
      </nav>
    </div>
  );
}
