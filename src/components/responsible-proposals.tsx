import { respondResponsible } from "@/app/(interno)/responsible-proposal-actions";
import { AskButton } from "@/components/confirmations/answer-button";

export type ResponsibleProposal = {
  id: string;
  team: string;
  proposedBy: string | null;
};

/**
 * E17 T3 · propuesta de Responsable: el equipo sigue gestionado como hasta ahora
 * hasta que la persona acepta (acta L965).
 */
export function ResponsibleProposals({
  proposals,
  volver,
  lead = true,
}: {
  proposals: ResponsibleProposal[];
  volver?: "avisos";
  /** False when another card already has the screen's solid button. */
  lead?: boolean;
}) {
  if (!proposals.length) return null;
  return (
    <section
      className="panel invitation-offers"
      aria-labelledby="responsible-offers-title"
    >
      <h2 id="responsible-offers-title">Te propusieron como Responsable</h2>
      <ul className="member-list">
        {proposals.map((p, index) => (
          <li key={p.id}>
            <strong>{p.team}</strong>
            <div className="muted">
              {p.proposedBy ? `${p.proposedBy} te propuso. ` : ""}
              Si aceptás, gestionás sus facultades.
            </div>
            <form action={respondResponsible} className="answer-stack">
              <input type="hidden" name="proposal" value={p.id} />
              {volver && <input type="hidden" name="volver" value={volver} />}
              <AskButton
                name="accept"
                value="si"
                variant={lead && index === 0 ? "default" : "outline"}
                question={`¿Aceptás ser Responsable de ${p.team}?`}
              >
                Aceptar
              </AskButton>
              <AskButton
                variant="outline"
                name="accept"
                value="no"
                question={`¿Rechazás ser Responsable de ${p.team}?`}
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
