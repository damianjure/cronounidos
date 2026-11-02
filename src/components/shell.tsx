"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clock, Ellipsis, UserRound } from "lucide-react";
import { Button } from "./ui/button";
import { MobileLayoutContext } from "./use-mobile-layout";
import { LinkProgress } from "./link-progress";
import { NoticeBell } from "./notice-bell";
import { LiveMessageBanner } from "./live-message-banner";
import { useDisplayMode } from "./display-mode";
import { RouteArrival } from "./route-arrival";
import { isSectionActive } from "@/lib/schedule-list";
import { navigationFor, type NavKey } from "@/lib/nav";
import { useNavContext } from "./use-nav-context";
import { navIcons as icons } from "./nav-icons";
const sidebarGroups: { title: string; keys: NavKey[] }[] = [
  {
    title: "Reuniones",
    keys: [
      "inicio",
      "miArea",
      "cronograma",
      "enVivo",
      "proxima",
      "calendario",
      "confirmaciones",
    ],
  },
  { title: "Gente", keys: ["personas", "disponibilidad", "feedback"] },
  { title: "Música", keys: ["canciones", "repertorio", "pedidos"] },
  { title: "Cuenta", keys: ["administracion", "configuracion"] },
];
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
              <Clock size={25} aria-hidden="true" />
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
  const guest =
    navigation.access === "anonymous" ||
    navigation.access === "pending" ||
    navigation.access === "loading";
  // One tree for guests and members: navigation access resolves after the
  // first render, and swapping trees would remount <main> and the page inside
  // it, discarding anything typed or opened meanwhile. Pieces that only one
  // audience gets stay in fixed slots so the content keeps its position.
  const section = navigation.all
    .filter((entry) => path === entry.href || path.startsWith(`${entry.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const crumbs = section
    ? [
        { label: section.label, href: section.href },
        ...(path.length > section.href.length
          ? [
              {
                label:
                  path === "/cronograma/nueva" ? "Nueva reunión" : "Detalle",
                href: path,
              },
            ]
          : []),
      ]
    : [];
  return (
    <div
      className={guest ? "shell guest-shell" : "shell"}
      data-preview={desktop && mobile ? "mobile" : "desktop"}
    >
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      {!guest && (
        <aside className="sidebar">
          <Link href="/" className="logo">
            <span className="brand-mark">
              <Clock size={25} />
            </span>
            <span>
              Crono US<small>Unidos para Servir</small>
            </span>
          </Link>
          <nav aria-label="Navegación principal">
            {sidebarGroups.map(({ title, keys }) => {
              const links = navigation.all.filter((l) => keys.includes(l.key));
              if (!links.length) return null;
              return (
                <div key={title} className="sidebar-group">
                  <p>{title}</p>
                  {links.map(({ key, href, label }) => {
                    const Icon = icons[key];
                    return (
                      <Link key={href} href={href} aria-current={active(href)}>
                        <Icon size={18} />
                        {label}
                        <LinkProgress />
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </nav>
          <div className="sidebar-footer">
            <Link href="/">Ver agenda pública</Link>
          </div>
        </aside>
      )}
      <header className="topbar">
        <Link
          href="/"
          className="logo"
          aria-label={guest ? "Crono US · agenda pública" : undefined}
        >
          <span className="brand-mark">
            <Clock size={23} aria-hidden={guest || undefined} />
          </span>
          <span>Crono US</span>
        </Link>
        {guest ? (
          (navigation.access === "anonymous" ||
            navigation.access === "loading") && (
            <Button asChild variant="outline">
              <Link href="/ingresar">
                Ingresar
                <LinkProgress />
              </Link>
            </Button>
          )
        ) : (
          <>
            <nav className="topbar-crumbs" aria-label="Ubicación">
              {crumbs.map((crumb, index) =>
                index === crumbs.length - 1 ? (
                  <span key={crumb.label} aria-current="page">
                    {crumb.label}
                  </span>
                ) : (
                  <Link key={crumb.label} href={crumb.href}>
                    {crumb.label}
                  </Link>
                ),
              )}
            </nav>
            <div className="topbar-actions">
              <NoticeBell />
              <Link
                className="icon-button"
                href="/inicio"
                aria-label="Mi espacio"
                title="Mi espacio"
              >
                <UserRound size={20} aria-hidden="true" />
              </Link>
            </div>
          </>
        )}
      </header>
      <RouteArrival />
      <main id="contenido" className="main">
        {!guest && <LiveMessageBanner />}
        <MobileLayoutContext.Provider value={!desktop || mobile}>
          {children}
        </MobileLayoutContext.Provider>
      </main>
      {!guest && (
        <nav className="bottom-nav" aria-label="Navegación móvil">
          {[
            ...navigation.primary.map((entry) => ({
              ...entry,
              // The bottom bar has no room for two-line labels.
              label: entry.key === "personas" ? "Personas" : entry.label,
              icon: icons[entry.key],
            })),
            { href: "/mas", label: "Más", icon: Ellipsis },
          ].map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={active(href)}>
              <Icon size={22} />
              {label}
              <LinkProgress />
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
