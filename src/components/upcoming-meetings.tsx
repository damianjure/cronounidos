import Link from "next/link";
import { timeLabel } from "@/lib/date-label";
import {
  meetingDateKey,
  meetingDayLabel,
  upperFirst,
  type PublicMeeting,
} from "@/lib/agenda/public-summary";
import { calendarLink, directionsLink } from "@/lib/agenda/meeting-links";
import { DateTile } from "@/components/date-tile";
import { TapList, TapRow } from "@/components/tap-row";
import type { PublicRow } from "@/components/public-agenda";
import type { MeetingHeader } from "@/lib/agenda/meeting-header";

// What a visitor needs: which day, at what time, and the public plan itself
// (E8 · option 16: navy header and the program in view). The length of the
// meeting is internal and is not shown.
export function UpcomingMeetings({
  next,
  later,
  address = null,
  header = null,
  program = [],
  laterTitles = {},
}: {
  next: PublicMeeting;
  later: PublicMeeting[];
  // The church address, when one is loaded: it enables «Cómo llegar».
  address?: string | null;
  /** Church, title and series of the next meeting, when they could be read. */
  header?: MeetingHeader | null;
  /** Public blocks of the next meeting, already ordered by start. */
  program?: PublicRow[];
  /** Public title of each following meeting that has one, by meeting id. */
  laterTitles?: Record<string, string>;
}) {
  const directions = directionsLink(address);
  return (
    <div className="upcoming">
      <section className="panel upcoming-next">
        <p className="upcoming-kicker">
          Próxima reunión{header?.church && ` · ${header.church}`}
        </p>
        {header?.title && (
          <p className="upcoming-title">
            {header.title}
            {header.series && (
              <span className="upcoming-series"> · {header.series}</span>
            )}
          </p>
        )}
        <h2>{upperFirst(meetingDayLabel(next.startsAt, next.timezone))}</h2>
        <p className="upcoming-when">
          <time dateTime={next.startsAt}>
            {timeLabel(next.startsAt, next.timezone)}
          </time>
        </p>
        {next.running && (
          <p>
            <strong className="now-badge">Ahora </strong>
            {next.running}
          </p>
        )}
        <p className="upcoming-actions">
          <a
            href={calendarLink({
              startsAt: next.startsAt,
              durationSeconds: next.durationSeconds,
              title: header?.title ?? "Reunión",
              address,
            })}
            target="_blank"
            rel="noopener noreferrer"
          >
            Agendar
          </a>
          {directions && (
            <a href={directions} target="_blank" rel="noopener noreferrer">
              Cómo llegar
            </a>
          )}
        </p>
      </section>
      <section
        className="upcoming-program"
        aria-labelledby="upcoming-program-title"
      >
        {program.length > 0 && (
          <>
            <h2 id="upcoming-program-title">El programa</h2>
            <ol>
              {program.map((block) => (
                <li key={block.sort_order}>
                  <time dateTime={block.starts_at}>
                    {timeLabel(block.starts_at, block.timezone)}
                  </time>
                  <span>{block.activity}</span>
                </li>
              ))}
            </ol>
          </>
        )}
        <Link className="button-text" href={`/reuniones/${next.id}`}>
          Ver horario completo
        </Link>
      </section>
      {later.length > 0 && (
        <section>
          <h2 className="upcoming-later-title">Después</h2>
          <TapList label="Próximas reuniones">
            {later.map((m) => (
              <TapRow
                key={m.id}
                href={`/reuniones/${m.id}`}
                lead={
                  <DateTile
                    date={meetingDateKey(m.startsAt, m.timezone)}
                    kind="weekday"
                  />
                }
                title={upperFirst(meetingDayLabel(m.startsAt, m.timezone))}
                detail={
                  <>
                    <time dateTime={m.startsAt}>
                      {timeLabel(m.startsAt, m.timezone)}
                    </time>
                    {laterTitles[m.id] && ` · ${laterTitles[m.id]}`}
                  </>
                }
              />
            ))}
          </TapList>
        </section>
      )}
    </div>
  );
}
