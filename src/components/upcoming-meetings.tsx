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

// What a visitor needs: which day, at what time, and where to read the plan.
// The length of the meeting is internal and is not shown.
export function UpcomingMeetings({
  next,
  later,
  address = null,
}: {
  next: PublicMeeting;
  later: PublicMeeting[];
  // The church address, when one is loaded: it enables «Cómo llegar».
  address?: string | null;
}) {
  const directions = directionsLink(address);
  return (
    <div className="upcoming">
      <section className="panel upcoming-next">
        <p className="pill">Próxima</p>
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
        <Link className="button button-primary" href={`/reuniones/${next.id}`}>
          Ver horario completo
        </Link>
        <p className="upcoming-actions">
          <a
            href={calendarLink({
              startsAt: next.startsAt,
              durationSeconds: next.durationSeconds,
              title: "Reunión",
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
                  <time dateTime={m.startsAt}>
                    {timeLabel(m.startsAt, m.timezone)}
                  </time>
                }
              />
            ))}
          </TapList>
        </section>
      )}
    </div>
  );
}
