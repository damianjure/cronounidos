import Link from "next/link";
import {
  EllipsisVertical,
  Library,
  ListMusic,
  type LucideIcon,
} from "lucide-react";
import { renderLoadProblem } from "@/components/load-state";
import { loadTeToca, TeTocaCard } from "@/components/meeting/te-toca";
import { navIcons } from "@/components/nav-icons";
import { originQuery } from "@/lib/back-to";
import { dateLabel } from "@/lib/date-label";
import {
  canShareProgram,
  hasPersonas,
  loadMeetingContents,
  loadMeetingNav,
  programaHref,
  visibleMoments,
  type ContenidoTab,
  type Moment,
  type MeetingNav as Nav,
} from "@/lib/meeting-nav";

export type Sub = "programa" | "personas" | ContenidoTab;
/**
 * One icon per tab of Preparar, the ones the app already uses for the same
 * destinations (`nav-icons.ts`).
 */
export const PREPARAR_ICONS: Record<Sub, LucideIcon> = {
  programa: navIcons.cronograma,
  personas: navIcons.personas,
  musica: ListMusic,
  material: Library,
};
const CONTENIDO_LABEL: Record<ContenidoTab, string> = {
  musica: "Música",
  material: "Material",
};
const CONTENIDO_HREF: Record<ContenidoTab, (id: string) => string> = {
  musica: (id) => `/repertorio/${id}`,
  material: (id) => `/material/${id}`,
};
const MOMENT_LABEL: Record<Moment, string> = {
  preparar: "Preparar",
  envivo: "En vivo",
  cierre: "Cierre",
};

/**
 * Header shared by every screen of one meeting: the date with «⋮» (Compartir),
 * the three moments and, inside Preparar, Programa | Personas. Pure: the data comes
 * from `MeetingNav`, so it renders the same for the same facts.
 */
export function MeetingMoments({
  id,
  nav,
  moment,
  sub,
  contents = [],
  volver,
  bare = false,
  share = true,
}: {
  id: string;
  nav: Nav;
  moment: Moment;
  sub?: Sub;
  /** Música and Material, in order: empty when no team of the person has content. */
  contents?: readonly ContenidoTab[];
  /** Where «‹» goes: kept on every tab. */
  volver?: string;
  /** The screen already says the date and has its own «⋮». */
  bare?: boolean;
  /** False when the screen already has a «⋮» with «Compartir programa». */
  share?: boolean;
}) {
  const moments = visibleMoments(nav);
  const ProgramaIcon = PREPARAR_ICONS.programa;
  const PersonasIcon = PREPARAR_ICONS.personas;
  const subs = hasPersonas(nav) || contents.length > 0;
  const origin = originQuery(volver);
  const programa = `${programaHref(id, nav)}${origin}`;
  const hrefs: Record<Moment, string> = {
    preparar: programa,
    envivo: `/cronograma/${id}/en-vivo${origin}`,
    cierre: `/cronograma/${id}/cierre${origin}`,
  };
  return (
    <div className="reunion-moments" data-sub={sub}>
      {!bare && (
        <div className="reunion-head">
          {nav.date && (
            <p className="muted reunion-date">
              <time dateTime={nav.date}>{dateLabel(nav.date)}</time>
            </p>
          )}
          {share && canShareProgram(nav) && (
            <details className="consult-share reunion-share">
              <summary
                className="button button-outline consult-more"
                aria-label="Más acciones"
              >
                <EllipsisVertical size={20} aria-hidden="true" />
              </summary>
              <div className="consult-share-menu">
                <Link
                  className="button button-outline"
                  href={`/cronograma/${id}/compartir`}
                >
                  Compartir programa
                </Link>
              </div>
            </details>
          )}
        </div>
      )}
      {nav.status !== "cancelled" && (
        <nav className="reunion-tabs" aria-label="Momentos de la reunión">
          {moments.map((m) => (
            <Link
              key={m}
              replace
              href={hrefs[m]}
              aria-current={m === moment ? "page" : undefined}
            >
              {MOMENT_LABEL[m]}
            </Link>
          ))}
        </nav>
      )}
      {moment === "preparar" && subs && (
        <nav className="reunion-sub" aria-label="Preparar">
          <Link
            replace
            href={programa}
            aria-current={sub === "programa" ? "page" : undefined}
          >
            <ProgramaIcon size={18} aria-hidden="true" />
            Programa
          </Link>
          {hasPersonas(nav) && (
            <Link
              replace
              href={`/cronograma/${id}/personas${origin}`}
              aria-current={sub === "personas" ? "page" : undefined}
            >
              <PersonasIcon size={18} aria-hidden="true" />
              Personas
            </Link>
          )}
          {contents.map((tab) => {
            const Icon = PREPARAR_ICONS[tab];
            return (
              <Link
                key={tab}
                replace
                href={`${CONTENIDO_HREF[tab](id)}${origin}`}
                aria-current={sub === tab ? "page" : undefined}
              >
                <Icon size={18} aria-hidden="true" />
                {CONTENIDO_LABEL[tab]}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}

/** Server wrapper: reports technical failures without deciding page access. */
export async function MeetingNav({
  id,
  moment,
  sub,
  volver,
  bare,
  share,
}: {
  id: string;
  moment: Moment;
  sub?: Sub;
  volver?: string;
  bare?: boolean;
  share?: boolean;
}) {
  const outcome = await loadMeetingNav(id);
  if (outcome.kind === "failure") return renderLoadProblem(outcome, false);
  if (outcome.kind !== "loaded") return null;
  // «Te toca» goes on top of Preparar, where the person gets ready; the live
  // and closing moments have their own screens.
  const preparar = moment === "preparar";
  const [teToca, contents] = preparar
    ? await Promise.all([loadTeToca(id), loadMeetingContents(id)])
    : [null, { tabs: [] as ContenidoTab[] }];
  return (
    <>
      {teToca && <TeTocaCard read={teToca} contents={contents.tabs} />}
      <MeetingMoments
        id={id}
        nav={outcome.data}
        moment={moment}
        sub={sub}
        contents={contents.tabs}
        volver={volver}
        bare={bare}
        share={share}
      />
    </>
  );
}
