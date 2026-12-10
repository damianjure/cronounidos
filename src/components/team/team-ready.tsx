import { StatusPill } from "@/components/status-pill";
import { readyLabel, readyPill, type TeamReadyMeeting } from "@/lib/team-ready";
import { dateLabel } from "@/lib/date-label";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmForm } from "@/components/confirm-form";
import { markTeamReady } from "@/app/(interno)/mi-area/equipo/actions";
import { missingWarning } from "@/app/(interno)/mi-area/equipo/ready-warning";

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
              {(() => {
                const missing = meeting.required - meeting.confirmed;
                const fields = (
                  <>
                    <input type="hidden" name="team" value={teamId} />
                    <input
                      type="hidden"
                      name="meeting"
                      value={meeting.meetingId}
                    />
                    <SubmitButton
                      variant={
                        meeting.state === "ready" ? "outline" : "default"
                      }
                      pendingText="Marcando…"
                    >
                      {meeting.state === "ready"
                        ? "Volver a marcar listo"
                        : "Marcar listo"}
                    </SubmitButton>
                  </>
                );
                // Incomplete team: it can still be marked, but asks first.
                return missing > 0 ? (
                  <ConfirmForm
                    action={markTeamReady}
                    confirm={{
                      title: "Equipo listo",
                      description: missingWarning(missing),
                      confirmLabel: "Marcar igual",
                    }}
                  >
                    {fields}
                  </ConfirmForm>
                ) : (
                  <form action={markTeamReady}>{fields}</form>
                );
              })()}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
