import { respondOffer } from "@/app/(interno)/invitation-offer-actions";
import { SubmitButton } from "@/components/submit-button";
import { dateLabel } from "@/lib/date-label";
import { levelLabel, type InvitationOffer } from "@/lib/invitation-offers";

/**
 * ONE notification for every pending team offer: each team is accepted or
 * rejected on its own, without a reason, and the ones left pending keep their
 * expiry. `accepted` is how many teams the account already has by invitation.
 */
export function InvitationOffers({
  offers,
  accepted,
}: {
  offers: InvitationOffer[];
  accepted: number;
}) {
  if (!offers.length) return null;
  const who = offers.find((o) => o.invited_by)?.invited_by;
  return (
    <section className="panel invitation-offers" aria-labelledby="offers-title">
      <h2 id="offers-title">
        {offers.length === 1
          ? "Te invitaron a un equipo"
          : `Te invitaron a ${offers.length} equipos`}
      </h2>
      <p className="muted">
        {who ? `${who} te invitó. ` : ""}
        Aceptá o rechazá cada equipo por separado; podés dejar alguno para
        después.
        {accepted === 0 ? " Todavía no aceptaste ningún equipo." : ""}
      </p>
      <ul className="member-list">
        {offers.map((o) => (
          <li key={o.id}>
            <strong>
              {o.team} · {levelLabel(o.level)}
            </strong>
            <div className="muted">
              Vence el {dateLabel(o.expires_at.slice(0, 10))}
            </div>
            <form action={respondOffer} className="inline-form">
              <input type="hidden" name="offer" value={o.id} />
              <SubmitButton name="accept" value="si" pendingText="Enviando…">
                Aceptar
              </SubmitButton>
              <SubmitButton
                variant="outline"
                name="accept"
                value="no"
                pendingText="Enviando…"
              >
                Rechazar
              </SubmitButton>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
