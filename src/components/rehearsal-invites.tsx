import { AskButton } from "@/components/confirmations/answer-button";
import { shortDayLabel } from "@/lib/home-emphasis";
import type { RehearsalInvite } from "@/lib/my-invitations";
import { respondRehearsalInvitation } from "@/lib/rehearsal-actions";

/** «mar 29/12», to use inside a sentence. */
const day = (iso: string) => {
  const label = shortDayLabel(iso);
  return label.charAt(0).toLowerCase() + label.slice(1);
};

export function RehearsalInvites({
  invites,
  volver,
  inCard = false,
  lead = true,
}: {
  invites: RehearsalInvite[];
  volver?: "avisos";
  /** Inside another card (Inicio): no card of its own. */
  inCard?: boolean;
  /** False when another card already has the screen's solid button. */
  lead?: boolean;
}) {
  if (!invites.length) return null;
  const Title = inCard ? "h3" : "h2";
  return (
    <section
      className={inCard ? "rehearsal-invite-rows" : "panel rehearsal-invite"}
      aria-labelledby="rehearsal-inv-title"
    >
      <Title
        id="rehearsal-inv-title"
        className={inCard ? "visually-hidden" : undefined}
      >
        Invitación a ensayo
      </Title>
      <ul className="member-list">
        {invites.map((i, index) => (
          <li key={i.invitation_id}>
            <strong>
              {i.previous_date
                ? `${i.owner_team_name} cambió la fecha del ensayo`
                : `${i.owner_team_name} invita a ${i.team_name}`}
            </strong>
            <div className="muted">
              {i.title} · {day(i.date)} · {i.start_local_time.slice(0, 5)}
            </div>
            <p className="muted">
              {i.previous_date
                ? `Antes era el ${day(i.previous_date)}. Si no respondés, ${i.team_name} sigue en el ensayo.`
                : `Si aceptás, ${i.team_name} verá este ensayo y podrás asignar personas.`}
            </p>
            <form action={respondRehearsalInvitation} className="answer-stack">
              <input type="hidden" name="invitation" value={i.invitation_id} />
              <input type="hidden" name="date" value={i.date} />
              {volver && <input type="hidden" name="volver" value={volver} />}
              <AskButton
                name="accept"
                value="si"
                variant={lead && index === 0 ? "default" : "outline"}
                question={
                  i.previous_date
                    ? `¿${i.team_name} va al ensayo el ${day(i.date)}?`
                    : `¿Aceptás la invitación al ensayo «${i.title}»?`
                }
              >
                {i.previous_date ? "Podemos ir" : "Aceptar"}
              </AskButton>
              <AskButton
                variant="outline"
                name="accept"
                value="no"
                question={
                  i.previous_date
                    ? `¿${i.team_name} deja el ensayo? Pierde sus puestos y tareas, y se avisa a sus personas.`
                    : `¿Rechazás la invitación al ensayo «${i.title}»?`
                }
              >
                {i.previous_date ? "No podemos" : "Rechazar"}
              </AskButton>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
