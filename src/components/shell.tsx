"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { use, useSyncExternalStore } from "react";
import { usesPageStandard } from "@/lib/pantalla-estandar";
import { BookOpen, Clock, MessageCircle } from "lucide-react";
import { NavMenuIcon } from "@/components/ui-icons";
import { Button } from "./ui/button";
import { MobileLayoutContext } from "./use-mobile-layout";
import { LinkProgress } from "./link-progress";
import {
  BandejaBadgeMark,
  badgeState,
  useBandejaCounts,
} from "./bandeja/count-badge";
import { useDisplayMode } from "./display-mode";
import { RouteArrival } from "./route-arrival";
import { MenuDismiss } from "./menu-dismiss";
import {
  menuGroups,
  navCrumbs,
  bottomCurrent,
  navigationFor,
  ownsPath,
} from "@/lib/nav";
import { useNavContext } from "./use-nav-context";
import type { ShellStart } from "@/lib/nav-initial";
import { navIcons as icons } from "./nav-icons";
import { LogoutForm } from "./logout-form";
import { SubmitButton } from "./submit-button";
import { AccountAvatar } from "./account-avatar";
// Starts empty and needs Supabase Realtime, so it loads after hydration.
const LiveMessageBanner = dynamic(
  () =>
    import("./live-message-banner")
      .then((m) => m.LiveMessageBanner)
      // Optional: a failed chunk must never take the page down.
      .catch(() => () => null),
  { ssr: false },
);
// «?volver=» of the current address, read without the search-params hook: that
// one needs a Suspense boundary around the whole shell. A new path re-renders the shell,
// and the back and forward buttons fire popstate.
const onHistory = (change: () => void) => {
  window.addEventListener("popstate", change);
  return () => window.removeEventListener("popstate", change);
};
function useVolver() {
  const search = useSyncExternalStore(
    onHistory,
    () => window.location.search,
    () => "",
  );
  return new URLSearchParams(search).get("volver") ?? undefined;
}

const NO_START: ShellStart = {
  initialNav: undefined,
  supportHref: null,
  guideHref: null,
};

export function Shell({
  children,
  start,
}: {
  children: React.ReactNode;
  /** Without it the browser loads the menu on its own. */
  start?: Promise<ShellStart>;
}) {
  const { initialNav, supportHref, guideHref } = start ? use(start) : NO_START;
  const path = usePathname();
  const { mobile, desktop } = useDisplayMode();
  // U2: the sidebar lists every authorized option (no «Más»); the bottom bar
  // keeps three and sends the rest to «Más».
  const navState = useNavContext(path, initialNav);
  const navigation = navigationFor(navState.context, navState.access);
  // The deepest destination that owns the path is the current one, so
  // «Contenidos» (under /cronograma) does not light up «Cronograma» too.
  const owner = navigation.all
    .filter((entry) => ownsPath(entry, path))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const active = (href: string) =>
    href === owner ? ("page" as const) : undefined;
  // The number on «Bandeja»; null (unknown or a failed read) draws nothing.
  const counts = useBandejaCounts(path);
  const badge = counts && badgeState(counts);
  const volver = useVolver();
  const bottomOwner = bottomCurrent(navigation, path, volver);
  const authPage = [
    "/ingresar",
    "/registro",
    "/recuperar",
    "/actualizar-clave",
    // The one-time link page: a single action, no «Ingresar» competing with it.
    "/confirmar-enlace",
    // After signing out the internal menu has nothing to offer.
    "/salida",
  ].includes(path);
  if (authPage)
    return (
      <div
        className={
          path === "/ingresar"
            ? "shell auth-shell login-shell"
            : "shell auth-shell"
        }
      >
        <a className="skip-link" href="#contenido">
          Saltar al contenido
        </a>
        <header className="auth-header">
          <Link href="/" className="logo" aria-label="Crono US · ir a Inicio">
            <span className="brand-mark">
              <Clock size={25} aria-hidden="true" />
            </span>
            <span>Crono US</span>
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
    navigation.access === "loading" ||
    navigation.access === "unavailable";
  // One tree for guests and members: navigation access resolves after the
  // first render, and swapping trees would remount <main> and the page inside
  // it, discarding anything typed or opened meanwhile. Pieces that only one
  // audience gets stay in fixed slots so the content keeps its position.
  const crumbs = navCrumbs(navigation.all, path);
  return (
    <div
      className={guest ? "shell guest-shell" : "shell"}
      data-preview={desktop && mobile ? "mobile" : "desktop"}
      data-live={path.startsWith("/en-vivo/") ? "" : undefined}
    >
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      {!guest && (
        <aside className="sidebar">
          <Link href="/inicio" className="logo">
            <span className="brand-mark">
              <Clock size={25} />
            </span>
            <span>
              Crono US<small>Unidos para Servir</small>
            </span>
          </Link>
          <nav aria-label="Navegación principal">
            {menuGroups.map(({ title, keys }) => {
              const links = navigation.all.filter((l) => keys.includes(l.key));
              if (!links.length) return null;
              return (
                <div key={title} className="sidebar-group">
                  <p>{title}</p>
                  {links.map(({ key, href, label }) => {
                    const Icon = icons[key];
                    const mark = key === "bandeja" ? badge : null;
                    return (
                      <Link key={href} href={href} aria-current={active(href)}>
                        <Icon size={18} />
                        {mark ? (
                          <>
                            <span aria-hidden="true">{label}</span>
                            <span className="sr-only">{mark.label}</span>
                          </>
                        ) : (
                          label
                        )}
                        {mark && <BandejaBadgeMark state={mark} />}
                        <LinkProgress />
                      </Link>
                    );
                  })}
                </div>
              );
            })}
            {(guideHref || supportHref) && (
              <div className="sidebar-group">
                {guideHref && (
                  <a href={guideHref} target="_blank" rel="noreferrer">
                    <BookOpen size={18} aria-hidden="true" />
                    Cómo se usa Crono US
                  </a>
                )}
                {supportHref && (
                  <a href={supportHref} target="_blank" rel="noreferrer">
                    <MessageCircle size={18} aria-hidden="true" />
                    Escribinos por WhatsApp
                  </a>
                )}
              </div>
            )}
          </nav>
        </aside>
      )}
      <header className="topbar">
        <Link
          href={guest ? "/" : "/inicio"}
          className="logo"
          aria-label={guest ? "Crono US · ir a Inicio" : undefined}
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
              <details className="overflow-menu" data-menu>
                <summary aria-label="Menú de cuenta" title="Menú de cuenta">
                  <AccountAvatar path={path} />
                </summary>
                <div className="overflow-menu-panel">
                  <Link href="/inicio">Inicio</Link>
                  <Link href="/cuenta">Mi cuenta</Link>
                  <LogoutForm>
                    <SubmitButton variant="outline" pendingText="Cerrando…">
                      Cerrar sesión
                    </SubmitButton>
                  </LogoutForm>
                </div>
              </details>
            </div>
          </>
        )}
      </header>
      <RouteArrival />
      <MenuDismiss />
      <main
        id="contenido"
        className={usesPageStandard(path) ? "main estandar" : "main"}
      >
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
              // The bottom bar has no room for long or two-line labels.
              label: entry.label,
              // «Bandeja» says how many wait for an answer, or that there is
              // something unread; the visible label stays short.
              mark: entry.key === "bandeja" ? badge : null,
              icon: icons[entry.key],
              live: entry.key === "enVivo",
            })),
            {
              href: "/mas",
              label: "Más",
              mark: null,
              icon: NavMenuIcon,
              live: false,
            },
          ].map(({ href, label, mark, icon: Icon, live }) => (
            <Link
              key={href}
              href={href}
              aria-current={href === bottomOwner ? "page" : undefined}
              data-live-link={live ? "" : undefined}
              // The stylesheet hides the visible label on very large text, so
              // the name cannot come from it.
              aria-label={mark ? undefined : label}
            >
              <Icon size={22} />
              {/* With a badge the link is named by the hidden text, not by
                  aria-label: the number drawn on it is not part of the label. */}
              <span
                className="bottom-nav-label"
                aria-hidden={!!mark || undefined}
              >
                {label}
              </span>
              {mark && <span className="sr-only">{mark.label}</span>}
              {mark && <BandejaBadgeMark state={mark} />}
              <LinkProgress />
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
