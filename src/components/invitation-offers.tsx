import { Check, X } from "lucide-react";
import { respondOffer } from "@/app/(interno)/invitation-offer-actions";
import { Avatar } from "@/components/avatar";
import { SubmitButton } from "@/components/submit-button";
import { initials } from "@/lib/avatar";
import { levelLabel, type InvitationOffer } from "@/lib/invitation-offers";

// «19/12» from the instant the offer expires.
const expiry = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/**
 * Invitaciones a equipos (Fase 6, pantalla 5, Mezcla): una tarjeta de pedido
 * por equipo, con quién invitó, el equipo en el título (para distinguirlas) y
 * «Como Integrante · vence 19/12». Solo la primera tiene el botón principal.
 * Cada equipo se acepta o rechaza por separado y sin motivo; `accepted` es
 * cuántos equipos ya tiene la cuenta por invitación.
 */
export function InvitationOffers({
  offers,
  accepted,
}: {
  offers: InvitationOffer[];
  accepted: number;
}) {
  if (!offers.length) return null;
  return (
    <section className="invitation-offers" aria-labelledby="offers-title">
      <h2 id="offers-title">
        {offers.length === 1
          ? "Tenés una invitación"
          : `Tenés ${offers.length} invitaciones`}
      </h2>
      <ul className="request-cards">
        {offers.map((o, i) => (
          <li key={o.id} className="panel request-card invitation-card">
            <div className="request-card-head">
              <Avatar
                size="md"
                initials={initials("", "", o.invited_by ?? "?")}
              />
              <div>
                <h3>
                  {o.invited_by
                    ? `${o.invited_by} te invitó a ${o.team}`
                    : `Te invitaron a ${o.team}`}
                </h3>
                <p className="muted">
                  Como {levelLabel(o.level)} · vence {expiry(o.expires_at)}
                </p>
              </div>
            </div>
            <form action={respondOffer} className="inline-form">
              <input type="hidden" name="offer" value={o.id} />
              <SubmitButton
                name="accept"
                value="si"
                variant={i === 0 ? "default" : "outline"}
                pendingText="Enviando…"
              >
                <Check size={18} aria-hidden="true" />
                Aceptar
              </SubmitButton>
              <SubmitButton
                variant="outline"
                name="accept"
                value="no"
                pendingText="Enviando…"
              >
                <X size={18} aria-hidden="true" />
                Rechazar
              </SubmitButton>
            </form>
          </li>
        ))}
      </ul>
      <p className="hint muted">
        Podés dejarlas para después.
        {accepted === 0 ? " Todavía no aceptaste ningún equipo." : ""}
      </p>
    </section>
  );
}
