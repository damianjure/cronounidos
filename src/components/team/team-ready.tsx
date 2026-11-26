import { StatusPill } from "@/components/status-pill";
import {
  readyLabel,
  readyPill,
  type TeamReadyMeeting,
  type TeamReadyRow,
} from "@/lib/team-ready";
import { dateLabel } from "@/lib/date-label";
import { SubmitButton } from "@/components/submit-button";
import { markTeamReady } from "@/app/(interno)/mi-area/equipo/actions";

/**
 * Plan 6.1: arriba del resumen de Puestos, cada equipo muestra «Listo»,
 * «Armando · n de m» o «Sin empezar». El estado lo deriva la base: si alguien se
 * baja después de la marca, el equipo vuelve solo a «Armando».
 */
export function TeamReadyStrip({ rows }: { rows: TeamReadyRow[] }) {
  if (rows.length === 0) return null;
  return (
    <section className="panel" aria-labelledby="equipo-listo-title">
      <h2 id="equipo-listo-title" className="reunion-kicker">
        Equipo listo
      </h2>
      <ul className="member-list">
        {rows.map((row) => (
          <li key={row.teamId} className="home-assignment">
            <strong>{row.name}</strong>{" "}
            <StatusPill
              tone={readyPill(row.state).tone}
              icon={readyPill(row.state).icon}
            >
              {readyLabel(row)}
            </StatusPill>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * «Mi equipo»: las reuniones por venir del equipo con su estado y el botón con
 * el que el Responsable lo marca listo. Al Coordinador le llega un aviso.
 */
export function TeamReadyList({
  teamId,
  meetings,
}: {
  teamId: string;
  meetings: TeamReadyMeeting[];
}) {
  return (
    <section className="panel" aria-labelledby="team-ready-title">
      <h2 id="team-ready-title">Equipo listo</h2>
      <p className="muted">
        Marcá el equipo como listo cuando ya esté armado: al Coordinador le
        llega un aviso. Si alguien se baja después, el equipo vuelve solo a
        «Armando» y podés volver a marcarlo.
      </p>
      {meetings.length === 0 ? (
        <p className="muted">Todavía no hay reuniones con este equipo.</p>
      ) : (
        <ul className="member-list">
          {meetings.map((meeting) => (
            <li key={meeting.meetingId} className="home-assignment">
              <div>
                <strong>{meeting.title}</strong>
                <p className="muted">
                  {dateLabel(meeting.date)}
                  {meeting.time ? ` · ${meeting.time}` : ""}
                </p>
                <p>
                  <StatusPill
                    tone={readyPill(meeting.state).tone}
                    icon={readyPill(meeting.state).icon}
                  >
                    {readyLabel(meeting)}
                  </StatusPill>
                </p>
              </div>
              <form action={markTeamReady}>
                <input type="hidden" name="team" value={teamId} />
                <input type="hidden" name="meeting" value={meeting.meetingId} />
                <SubmitButton
                  variant={meeting.state === "ready" ? "outline" : "default"}
                  pendingText="Marcando…"
                >
                  {meeting.state === "ready"
                    ? "Volver a marcar listo"
                    : "Marcar listo"}
                </SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
