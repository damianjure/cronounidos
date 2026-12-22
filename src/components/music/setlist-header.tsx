import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { MeetingMore } from "@/components/meeting/meeting-heading";
import { shortDayLabel } from "@/lib/home-emphasis";
import { programaHref, type MeetingNav } from "@/lib/meeting-nav";

/**
 * Header of the «Setlist» sub-screen (DECISIONS 09/12/2026): «‹ {reunión}» back
 * to the meeting, the title with the meeting's «⋮», and one small line with the
 * date, the time and what was shared. No meeting tabs on this screen.
 */
export function SetlistHeader({
  id,
  nav,
  title,
  status,
}: {
  id: string;
  /** Null when the meeting header could not be read: the screen still works. */
  nav: MeetingNav | null;
  /** Name of the meeting when `nav` is missing. */
  title?: string | null;
  /** What was shared, in a few words. */
  status: string;
}) {
  const when = nav?.date
    ? `${shortDayLabel(nav.date)}${nav.time ? ` · ${nav.time}` : ""}`
    : null;
  return (
    <div className="page-heading page-heading-detail meeting-heading setlist-heading">
      <Link
        className="back-link"
        href={nav ? programaHref(id, nav) : `/cronograma/${id}/ver`}
      >
        <ChevronLeft size={18} aria-hidden="true" />
        {nav?.title ?? title ?? "Reunión"}
      </Link>
      <div className="page-heading-actions">
        {nav && <MeetingMore id={id} nav={nav} />}
      </div>
      <div className="page-heading-title">
        <h1>Setlist</h1>
        <p className="muted meeting-meta">
          {when ? `${when} · ${status}` : status}
        </p>
      </div>
    </div>
  );
}
