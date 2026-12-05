import { AskButton } from "@/components/confirmations/answer-button";
import { dateLabel } from "@/lib/date-label";
import type { RehearsalInvite } from "@/lib/my-invitations";
import { respondRehearsalInvitation } from "@/lib/rehearsal-actions";

export function RehearsalInvites({
  invites,
  volver,
}: {
  invites: RehearsalInvite[];
  volver?: "avisos";
}) {
  if (!invites.length) return null;
  return (
    <section
      className="panel rehearsal-invite"
      aria-labelledby="rehearsal-inv-title"
    >
      <h2 id="rehearsal-inv-title">Invitación a ensayo</h2>
      <ul className="member-list">
        {invites.map((i) => (
          <li key={i.invitation_id}>
            <strong>
              {i.owner_team_name} invita a {i.team_name}
            </strong>
            <div className="muted">
              {i.title} · {dateLabel(i.date)} · {i.start_local_time.slice(0, 5)}
            </div>
            <p className="muted">
              Si aceptás, {i.team_name} verá este ensayo y podrás asignar
              personas.
            </p>
            <form action={respondRehearsalInvitation} className="answer-stack">
              <input type="hidden" name="invitation" value={i.invitation_id} />
              {volver && <input type="hidden" name="volver" value={volver} />}
              <AskButton
                name="accept"
                value="si"

                question={`¿Aceptás la invitación al ensayo «${i.title}»?`}
              >
                Aceptar
              </AskButton>
              <AskButton
                variant="outline"
                name="accept"
                value="no"
                question={`¿Rechazás la invitación al ensayo «${i.title}»?`}
              >
                Rechazar
              </AskButton>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
