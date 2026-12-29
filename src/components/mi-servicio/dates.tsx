import Link from "next/link";
import { DateTile } from "@/components/date-tile";
import { EmptyState } from "@/components/empty-state";
import { StatusPill } from "@/components/status-pill";
import { dateLabel } from "@/lib/date-label";
import type { ServiceDate } from "@/lib/mi-servicio";
import { answerChip } from "@/lib/status-chip";

export function ServiceDates({
  title,
  dates,
  empty,
  emptyHint,
  emptyAction,
}: {
  title: string;
  dates: ServiceDate[];
  empty: string;
  emptyHint?: string;
  /** The next step when there is nothing yet (e.g. mark availability). */
  emptyAction?: { href: string; label: string };
}) {
  const nothing = !dates.length && (
    <EmptyState
      title={empty}
      hint={emptyHint}
      action={
        emptyAction && (
          <Link className="button button-outline" href={emptyAction.href}>
            {emptyAction.label}
          </Link>
        )
      }
    />
  );
  // The heading stays when the list is empty, so «Pasadas» never floats untitled.
  return (
    <section aria-label={title}>
      <h2 className="section-heading">{title}</h2>
      {nothing || (
        <ul className="member-list">
          {dates.map(({ id, title, date, status }) => {
            const chip = answerChip(status);
            return (
              <li className="home-assignment service-date" key={id}>
                <DateTile date={date} />
                <div>
                  <Link href={`/cronograma/${id}/ver?volver=mi-servicio`}>
                    {title}
                  </Link>
                  <p className="muted">
                    <time dateTime={date}>{dateLabel(date)}</time>
                  </p>
                </div>
                <StatusPill tone={chip.tone} icon={chip.icon}>
                  {chip.label}
                </StatusPill>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
