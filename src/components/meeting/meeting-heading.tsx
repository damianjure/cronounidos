import type { ReactNode } from "react";
import Link from "next/link";
import { shortDayLabel } from "@/lib/home-emphasis";
import { minutesLabel } from "@/lib/live/model";
import { canShareProgram, type MeetingNav } from "@/lib/meeting-nav";
import { MenuIcon } from "@/components/ui-icons";

type Tone = "ok" | "neutral" | "bad";

/** The state of the meeting in one word, with the tone of its dot. */
type Heading = Pick<
  MeetingNav,
  "title" | "date" | "time" | "status" | "published" | "liveRunning"
>;

export function meetingState(nav: Heading): { label: string; tone: Tone } {
  if (nav.status === "cancelled") return { label: "Cancelada", tone: "bad" };
  if (nav.status === "finished")
    return { label: "Finalizada", tone: "neutral" };
  if (!nav.published) return { label: "Borrador", tone: "neutral" };
  if (nav.liveRunning) return { label: "En curso", tone: "ok" };
  return { label: "Publicada", tone: "ok" };
}

/**
 * Header of every screen of one meeting (E4, option 2): the title at 30/800,
 * «Dom 13/12 · 10:00» in tabular numbers with the state and its dot, and the
 * actions of the screen in the same row as the title.
 */
export function MeetingHeading({
  nav,
  span,
  actions,
  children,
}: {
  nav: Heading;
  /** End and length of the program; only the published program sends them. */
  span?: { end: string; durationSeconds: number } | null;
  /** Buttons of this screen («Editar», «⋮»): they sit right of the title. */
  actions?: ReactNode;
  /** A line between the title and the date (for example, a rehearsal label). */
  children?: ReactNode;
}) {
  const state = meetingState(nav);
  return (
    <div className="page-heading meeting-heading">
      <div>
        <h1>{nav.title}</h1>
        {children}
        <p className="meeting-meta">
          {nav.date && (
            <time dateTime={nav.date}>
              {shortDayLabel(nav.date)}
              {nav.time ? ` · ${nav.time}` : ""}
              {nav.time && span
                ? `–${span.end} · ${minutesLabel(span.durationSeconds).replaceAll(" ", "\u00a0")}`
                : ""}
            </time>
          )}
          <span className="meeting-state" data-tone={state.tone}>
            <span className="state-dot" aria-hidden="true"></span>
            {state.label}
          </span>
        </p>
      </div>
      {actions && <div className="meeting-heading-actions">{actions}</div>}
    </div>
  );
}

/** «⋮» with «Compartir programa», for screens that have no menu of their own. */
export function MeetingMore({ id, nav }: { id: string; nav: MeetingNav }) {
  if (!canShareProgram(nav)) return null;
  return (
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
  );
}
