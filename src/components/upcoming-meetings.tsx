import Link from "next/link";
import { timeLabel } from "@/lib/date-label";
import {
  durationLabel,
  meetingDayLabel,
  upperFirst,
  type PublicMeeting,
} from "@/lib/agenda/public-summary";

export function UpcomingMeetings({
  next,
  later,
}: {
  next: PublicMeeting;
  later: PublicMeeting[];
}) {
  return (
    <div className="upcoming">
      <section className="panel upcoming-next">
        <p className="pill">Próxima reunión</p>
        <h2>{upperFirst(meetingDayLabel(next.startsAt, next.timezone))}</h2>
        <p className="upcoming-when">
          <time dateTime={next.startsAt}>
            {timeLabel(next.startsAt, next.timezone)}
          </time>
          <span className="muted">
            Duración {durationLabel(next.durationSeconds)}
          </span>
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
      </section>
      {later.length > 0 && (
        <section className="panel">
          <h2>Después</h2>
          <ul className="upcoming-later">
            {later.map((m) => (
              <li key={m.id}>
                <Link href={`/reuniones/${m.id}`}>
                  <span>
                    {upperFirst(meetingDayLabel(m.startsAt, m.timezone))}
                  </span>
                  <time dateTime={m.startsAt}>
                    {timeLabel(m.startsAt, m.timezone)}
                  </time>
                  <span className="muted">
                    {durationLabel(m.durationSeconds)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
