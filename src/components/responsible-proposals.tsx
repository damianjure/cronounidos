import { respondResponsible } from "@/app/(interno)/responsible-proposal-actions";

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
}: {
  proposals: ResponsibleProposal[];
}) {
  if (!proposals.length) return null;
  return (
    <section
      className="panel invitation-offers"
      aria-labelledby="responsible-offers-title"
    >
      <h2 id="responsible-offers-title">Te propusieron como Responsable</h2>
      <ul className="member-list">
        {proposals.map((p) => (
          <li key={p.id}>
            <strong>{p.team}</strong>
            <div className="muted">
              {p.proposedBy ? `${p.proposedBy} te propuso. ` : ""}
              El equipo no pasa a ser autónomo hasta que aceptes; si aceptás,
              vas a poder gestionar sus facultades y recibirás un resumen para
              revisarlas.
            </div>
            <form action={respondResponsible} className="inline-form">
              <input type="hidden" name="proposal" value={p.id} />
              <button
                className="button button-primary"
                name="accept"
                value="si"
              >
                Aceptar
              </button>
              <button
                className="button button-outline"
                name="accept"
                value="no"
              >
                Rechazar
              </button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
