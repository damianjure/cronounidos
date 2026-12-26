import type { ReactNode } from "react";
import Link from "next/link";
import type { MeetingFacts } from "@/lib/meeting-facts";
import { canShareProgram, type MeetingNav } from "@/lib/meeting-nav";
import { clockAfter } from "@/lib/meeting-title";
import { OverflowMenu } from "@/components/overflow-menu";
import { MeetingStatePill } from "@/components/meeting/meeting-state-pill";
import { MeetingTitle } from "@/components/meeting/meeting-title";

export { MeetingStatePill };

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

/**
 * Header of every screen of one meeting. With `back` it is a detail header:
 * back link and actions in one row, the title below. On phones the title is the
 * card of the meeting and the tabs after it are its base (25/12/2026).
 */
export function MeetingHeading({
  nav,
  facts,
  span,
  back,
  actions,
  children,
}: {
  nav: Heading;
  /** Length and series, from `loadMeetingFacts`; the phone card shows them. */
  facts?: MeetingFacts;
  /** End and length of the program; only the published program sends them. */
  span?: { end: string; durationSeconds: number } | null;
  /** «‹ destino»: it takes the left of the header row. */
  back?: ReactNode;
  /** Buttons of this screen, at the right of the header row; «···» last. */
  actions?: ReactNode;
  /** A line between the title and the date (for example, a rehearsal label). */
  children?: ReactNode;
}) {
  return (
    <div
      className={`page-heading${back ? " page-heading-detail" : ""} meeting-heading meeting-card`}
    >
      {back}
      {actions && <div className="page-heading-actions">{actions}</div>}
      <MeetingTitle
        title={nav.title}
        date={nav.date}
        time={nav.time}
        end={span ? span.end : clockAfter(nav.time, facts?.durationSeconds)}
        durationSeconds={span?.durationSeconds}
        series={facts?.series}
        state={<MeetingStatePill {...meetingState(nav)} />}
      >
        {children}
      </MeetingTitle>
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
