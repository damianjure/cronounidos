import Link from "next/link";
import { CalendarPlus, Users } from "lucide-react";
import { MeetingStatePill } from "@/components/meeting/meeting-state-pill";
import { calendarLink } from "@/lib/agenda/meeting-links";
import {
  cardTitle,
  publicEnd,
  publicTimes,
  type PublicCard,
  type PublicRow,
} from "@/lib/agenda/public-meeting";
import {
  durationLabel,
  meetingDayLabel,
  meetingWhen,
  upperFirst,
} from "@/lib/agenda/public-summary";
import { timeLabel } from "@/lib/date-label";
import { OWN_HOME } from "@/lib/own-home";
import { nowKey } from "@/lib/public-now";

// What the shared link opens, for whoever serves in the meeting (owner,
// 27/12/2026). It opens without an account, so it never names people: «Ver
// personas» goes to the full program, which asks for the account.
export function PublicMeeting({
  id,
  card,
  rows,
  nowKeys = new Set<string>(),
}: {
  id: string;
  card: PublicCard;
  rows: PublicRow[];
  /** meeting:sort_order of the public activity that is running («Ahora»). */
  nowKeys?: Set<string>;
}) {
  const title = cardTitle(card);
  if (card.status !== "published")
    return (
      <>
        <section className="panel public-closed">
          <MeetingStatePill
            {...(card.status === "cancelled"
              ? { tone: "bad", label: "Esta reunión se canceló" }
              : { tone: "neutral", label: "Esta reunión ya terminó" })}
          />
          <h1>{title}</h1>
          <p>
            <time dateTime={card.starts_at}>
              {meetingWhen(card.starts_at, card.timezone)}
            </time>
          </p>
          {card.church && <p className="muted">{card.church}</p>}
        </section>
        <Link
          href={OWN_HOME}
          className="button button-outline public-closed-exit"
        >
          Ir a Inicio
        </Link>
      </>
    );
  const start = Date.parse(card.starts_at);
  const seconds = ((publicEnd(rows) ?? start) - start) / 1000;
  // A line written by whoever publishes has no activity behind it.
  const activities = rows.filter((row) => row.sort_order >= 0).length;
  return (
    <>
      <section className="panel public-card">
        {card.church && <p className="public-card-church">{card.church}</p>}
        <div>
          <h1>{title}</h1>
          {card.series && <p className="public-card-quiet">{card.series}</p>}
        </div>
        <p className="public-card-when">
          <time dateTime={card.starts_at}>
            {upperFirst(meetingDayLabel(card.starts_at, card.timezone))}
            <br />
            {publicTimes(card, rows)}
          </time>
        </p>
        <div className="public-card-actions">
          <Link
            href={`/cronograma/${id}/ver`}
            className="button button-primary"
            prefetch={false}
          >
            <Users size={18} aria-hidden="true" /> Ver personas
          </Link>
          <a
            className="button button-outline"
            href={calendarLink({
              startsAt: card.starts_at,
              durationSeconds: seconds || 3600,
              title,
              address: card.address,
            })}
            target="_blank"
            rel="noopener noreferrer"
          >
            <CalendarPlus size={18} aria-hidden="true" /> Agendar
          </a>
        </div>
        <p className="public-card-quiet">Los nombres se ven con tu cuenta.</p>
      </section>
      {rows.length > 0 && (
        <section
          className="public-program"
          aria-labelledby="public-program-title"
        >
          <div className="public-program-head">
            <h2 id="public-program-title">El programa</h2>
            <span className="muted">
              {[
                activities > 0 &&
                  (activities === 1
                    ? "1 actividad"
                    : `${activities} actividades`),
                seconds > 0 && durationLabel(seconds),
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
          <ol className="panel">
            {rows.map((row) => {
              const now = nowKeys.has(nowKey(row.meeting_id, row.sort_order));
              return (
                <li key={row.sort_order} data-now={now || undefined}>
                  <time dateTime={row.starts_at}>
                    {timeLabel(row.starts_at, row.timezone)}
                  </time>
                  <span>
                    {now && <strong className="now-badge">Ahora </strong>}
                    {row.activity}
                  </span>
                  <span className="muted">
                    {row.duration_seconds > 0 &&
                      durationLabel(row.duration_seconds)}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      )}
      {card.updated_at && (
        <p className="muted public-updated">
          Última actualización:{" "}
          {meetingDayLabel(card.updated_at, card.timezone)},{" "}
          {timeLabel(card.updated_at, card.timezone)}
        </p>
      )}
    </>
  );
}
