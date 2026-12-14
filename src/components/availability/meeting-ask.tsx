import { answerAsk } from "@/app/(interno)/disponibilidad/actions";
import { SubmitButton } from "@/components/submit-button";
import type { MeetingAsk } from "@/lib/availability/asks";
import { shortDayLabel } from "@/lib/home-emphasis";

const ANSWERS = [
  ["confirmed", "Puedo"],
  ["unavailable", "No puedo"],
  ["unsure", "Aún no lo sé"],
] as const;

/** «¿Podés el dom 20/12?»: only the date, also while the meeting is a draft. */
export function MeetingAskCard({
  ask,
  home = false,
}: {
  ask: MeetingAsk;
  home?: boolean;
}) {
  const day = shortDayLabel(ask.date);
  return (
    <div className="panel inicio-ask">
      <h3>¿Podés el {day.charAt(0).toLowerCase() + day.slice(1)}?</h3>
      {ask.new_items && <p className="muted">Es por: {ask.new_items}.</p>}
      {ask.answer === "unsure" && (
        <p className="muted">Respondiste «Aún no lo sé».</p>
      )}
      {ask.answer === "confirmed" && (
        <p className="muted">Respondiste «Puedo».</p>
      )}
      <form action={answerAsk} className="inicio-ask-actions">
        {home && <input type="hidden" name="volver" value="inicio" />}
        <input type="hidden" name="meetingId" value={ask.meeting_id} />
        {ask.answer === "confirmed" && (
          <input type="hidden" name="change" value="1" />
        )}
        {ANSWERS.map(([value, label]) => (
          <SubmitButton
            key={value}
            name="response"
            value={value}
            variant="outline"
            pendingText="Guardando…"
          >
            {label}
          </SubmitButton>
        ))}
      </form>
    </div>
  );
}
