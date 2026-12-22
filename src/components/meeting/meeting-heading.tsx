import type { ReactNode } from "react";
import Link from "next/link";
import { shortDayLabel } from "@/lib/home-emphasis";
import { minutesLabel } from "@/lib/live/model";
import { canShareProgram, type MeetingNav } from "@/lib/meeting-nav";
import { OverflowMenu } from "@/components/overflow-menu";

type Tone = "ok" | "neutral" | "bad";

/** The state of the meeting in one word, with the tone of its pill. */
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

/** «Publicada» and its exceptions look the same on every screen of a meeting. */
export function MeetingStatePill({
  tone,
  label,
}: {
  tone: Tone | "warn";
  label: string;
}) {
  return (
    <span className="st" data-tone={tone}>
      {label}
    </span>
  );
}

/**
 * Header of every screen of one meeting (E4, option 2): the title at 30/800,
 * «Dom 13/12 · 10:00» in tabular numbers with the state pill. With
 * `back` it is a detail header: back link and actions in one row, title below.
 */
export function MeetingHeading({
  nav,
  span,
  back,
  actions,
  children,
}: {
  nav: Heading;
  /** End and length of the program; only the published program sends them. */
  span?: { end: string; durationSeconds: number } | null;
  /** «‹ destino»: it takes the left of the header row. */
  back?: ReactNode;
  /** Buttons of this screen, at the right of the header row; «···» last. */
  actions?: ReactNode;
  /** A line between the title and the date (for example, a rehearsal label). */
  children?: ReactNode;
}) {
  const state = meetingState(nav);
  return (
    <div
      className={`page-heading${back ? " page-heading-detail" : ""} meeting-heading`}
    >
      {back}
      {actions && <div className="page-heading-actions">{actions}</div>}
      <div className="page-heading-title">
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
          <MeetingStatePill {...state} />
        </p>
      </div>
    </div>
  );
}

/** «···» with «Compartir programa», for screens that have no menu of their own. */
export function MeetingMore({ id, nav }: { id: string; nav: MeetingNav }) {
  if (!canShareProgram(nav)) return null;
  return (
    <OverflowMenu className="reunion-share">
      <Link href={`/cronograma/${id}/compartir`}>Compartir programa</Link>
    </OverflowMenu>
  );
}
