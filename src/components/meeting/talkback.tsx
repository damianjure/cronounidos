import { KeepForm } from "@/components/keep-form";
import { SubmitButton } from "@/components/submit-button";
import { BackField, type Back } from "@/components/meeting/personas-back";
import { setMeetingTalkback } from "@/lib/staffing-actions";
import type { Talkback } from "@/lib/staffing/board";

/** «Bruno Testers · Batería». */
export const talkbackName = (person: NonNullable<Talkback["chosen"]>) =>
  [person.name, person.roles.join(" y ")].filter(Boolean).join(" · ");

/**
 * «Quién hace Talkback» (owner, 02/01/2027): at the end of the A&A posts, under
 * «Quién lidera hoy». It is not a post: one person who already plays or sings
 * that day adds it, and it never holds anything back.
 */
export function TalkbackQuestion({
  meetingId,
  talkback,
  back,
}: {
  meetingId: string;
  talkback: Talkback;
  back?: Back;
}) {
  const { chosen, candidates, canSet } = talkback;
  if (!chosen && !canSet) return null;
  const text = (
    <span className="place-text">
      <strong>Quién hace Talkback</strong>
      <small>{chosen ? talkbackName(chosen) : "Falta elegir"}</small>
    </span>
  );
  const pick = (personId: string, label: string, on = false) => (
    <li key={personId || "none"}>
      <KeepForm action={setMeetingTalkback}>
        <input type="hidden" name="meetingId" value={meetingId} />
        <BackField back={back} />
        <input type="hidden" name="personId" value={personId} />
        <SubmitButton variant={on ? "default" : "outline"}>
          {label}
        </SubmitButton>
      </KeepForm>
    </li>
  );
  return (
    <div role="group" aria-label="Quién hace Talkback" className="team-lead">
      {!canSet ? (
        <p>{text}</p>
      ) : (
        <details>
          <summary>{text}</summary>
          {candidates.length === 0 ? (
            <p className="muted">Primero asigná los puestos.</p>
          ) : (
            <ul className="team-lead-list">
              {candidates.map((c) => pick(c.id, c.name, c.id === chosen?.id))}
              {chosen && pick("", "Nadie")}
            </ul>
          )}
        </details>
      )}
    </div>
  );
}
