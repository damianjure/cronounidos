import Link from "next/link";
import { renderLoadProblem } from "@/components/load-state";
import { loadTeToca, TeTocaCard } from "@/components/meeting/te-toca";
import { originQuery } from "@/lib/back-to";
import { dateLabel } from "@/lib/date-label";
import {
  canShareProgram,
  hasPersonas,
  loadMeetingContents,
  loadMeetingNav,
  meetingTabMoments,
  programaHref,
  todayInBuenosAires,
  type ContenidoTab,
  type Moment,
  type MeetingNav as Nav,
} from "@/lib/meeting-nav";
import { MenuIcon } from "@/components/ui-icons";

export type Sub = "programa" | "personas" | ContenidoTab;
const CONTENIDO_LABEL: Record<ContenidoTab, string> = {
  musica: "Música",
  material: "Material",
};
const CONTENIDO_HREF: Record<ContenidoTab, (id: string) => string> = {
  musica: (id) => `/repertorio/${id}`,
  material: (id) => `/material/${id}`,
};
const MOMENT_LABEL: Record<Exclude<Moment, "preparar">, string> = {
  envivo: "En vivo",
  cierre: "Cierre",
};

/**
 * Header shared by every screen of one meeting: the date with «⋮» (Compartir)
 * and one row of tabs (E4, option 6): Programa, Personas, Música, Material,
 * En vivo and Cierre, each only when it has something to show. Pure: the data
 * comes from `MeetingNav`, so it renders the same for the same facts.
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
  today = todayInBuenosAires(),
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
  /** yyyy-mm-dd, to decide Cierre; defaults to today in Buenos Aires. */
  today?: string;
}) {
  const shown = meetingTabMoments(nav, today);
  // The screen you are on is always in the row, so you see where you are.
  const later = (["envivo", "cierre"] as const).filter(
    (m) => shown.includes(m) || m === moment,
  );
  const origin = originQuery(volver);
  const programa = `${programaHref(id, nav)}${origin}`;
  const hrefs: Record<Exclude<Moment, "preparar">, string> = {
    envivo: `/cronograma/${id}/en-vivo${origin}`,
    cierre: `/cronograma/${id}/cierre${origin}`,
  };
  const onPrograma =
    moment === "preparar" && (sub ?? "programa") === "programa";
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
                <MenuIcon />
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
      <nav className="reunion-tabs" aria-label="Secciones de la reunión">
        <Link
          replace
          href={programa}
          aria-current={onPrograma ? "page" : undefined}
        >
          Programa
        </Link>
        {hasPersonas(nav) && (
          <Link
            replace
            href={`/cronograma/${id}/personas${origin}`}
            aria-current={
              moment === "preparar" && sub === "personas" ? "page" : undefined
            }
          >
            Personas
          </Link>
        )}
        {contents.map((tab) => (
          <Link
            key={tab}
            replace
            href={`${CONTENIDO_HREF[tab](id)}${origin}`}
            aria-current={
              moment === "preparar" && sub === tab ? "page" : undefined
            }
          >
            {CONTENIDO_LABEL[tab]}
          </Link>
        ))}
        {later.map((m) => (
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
  draftTime,
}: {
  id: string;
  moment: Moment;
  sub?: Sub;
  volver?: string;
  bare?: boolean;
  share?: boolean;
  /** Editor only: see `TeTocaCard`. */
  draftTime?: string;
}) {
  const outcome = await loadMeetingNav(id);
  if (outcome.kind === "failure") return renderLoadProblem(outcome, false);
  if (outcome.kind !== "loaded") return null;
  // «Te toca» goes on top of Preparar, where the person gets ready; the live
  // and closing moments have their own screens.
  const preparar = moment === "preparar";
  const [teToca, contents] = await Promise.all([
    preparar ? loadTeToca(id) : null,
    loadMeetingContents(id),
  ]);
  return (
    <>
      {teToca && (
        <TeTocaCard
          read={teToca}
          contents={contents.tabs}
          draftTime={draftTime}
        />
      )}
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
