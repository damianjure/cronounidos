import { RevealOnSave } from "@/components/availability/reveal-on-save";
import { AnswerButton } from "@/components/confirmations/answer-button";
import { answerDetail } from "@/components/confirmations/answer-detail";
import { rolesLabel } from "@/components/confirmations/response-forms";
import { expectedRows, postNames } from "@/lib/confirmations/model";
import { respondAssignments } from "@/lib/confirmation-actions";
import { dateLabel } from "@/lib/date-label";
import type { ConfirmMeeting } from "@/lib/respuestas";

/**
 * What the person is already assigned to on a day they blocked, with the same
 * «No puedo» as their turn. Read from what is saved, so it stays until it is
 * answered; once declined it says so instead of asking again.
 */
export function BlockedConflicts({
  meetings,
  personId,
  failed,
  saved,
}: {
  meetings: ConfirmMeeting[];
  personId: string;
  failed: boolean;
  /** Set right after saving days, so the notice is not left below the fold. */
  saved?: string;
}) {
  return (
    <>
      {failed && (
        <p className="notice error" role="alert">
          No pudimos revisar todo lo que tenés asignado esos días.
        </p>
      )}
      {meetings.length > 0 && (
        <section className="panel" aria-labelledby="conflicts-title">
          {saved &&
            meetings.some((m) =>
              m.own.some((r) => r.status !== "unavailable"),
            ) && <RevealOnSave stamp={saved} />}
          <h2 id="conflicts-title">Ya tenés algo esos días</h2>
          <ul className="member-list">
            {meetings.map((meeting) => {
              const open = meeting.own.filter(
                (r) => r.status !== "unavailable",
              );
              return (
                <li key={meeting.meetingId} className="home-assignment">
                  <div>
                    <strong>{meeting.title}</strong>
                    <p className="muted">
                      {dateLabel(meeting.date)} · {rolesLabel(meeting.own)}
                    </p>
                  </div>
                  {open.length ? (
                    <form action={respondAssignments}>
                      <input type="hidden" name="volver" value="aqui" />
                      <input
                        type="hidden"
                        name="meetingId"
                        value={meeting.meetingId}
                      />
                      <input type="hidden" name="personId" value={personId} />
                      <input
                        type="hidden"
                        name="expected"
                        value={JSON.stringify(expectedRows(open))}
                      />
                      <AnswerButton
                        status="unavailable"
                        variant="outline"
                        detail={answerDetail(meeting, postNames(open))}
                      >
                        Avisar que no puedo
                      </AnswerButton>
                    </form>
                  ) : (
                    <p className="muted">Ya avisaste que no podés.</p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
