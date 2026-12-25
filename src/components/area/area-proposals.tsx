import { SideForm } from "@/components/side-form";
import { SubmitButton } from "@/components/submit-button";
import type { areaPrepSchema } from "@/lib/area-prep";
import type { z } from "zod";
import {
  decideAreaProposal,
  proposeAreaTask,
} from "@/app/(interno)/mi-area/actions";

/** «Propuestas de Coordinación»: what waits for the Responsable. */
export function AreaProposals({
  meeting,
  team,
  proposals,
  canPropose,
}: Pick<z.infer<typeof areaPrepSchema>, "proposals"> & {
  meeting: string;
  team: string;
  canPropose: boolean;
}) {
  return (
    <>
      {(proposals.length > 0 || canPropose) && (
        <section
          className="panel area-tasks area-proposals"
          aria-labelledby="proposals-title"
        >
          <h2 id="proposals-title">Propuestas de Coordinación</h2>
          {proposals.length === 0 && (
            <p className="muted">No hay propuestas en espera.</p>
          )}
          <ul className="member-list">
            {proposals.map((proposal) => (
              <li key={proposal.id}>
                <h3>
                  {proposal.title}{" "}
                  <span className="st" data-tone="neutral">
                    {proposal.required ? "Necesaria" : "Opcional"}
                  </span>
                </h3>
                {proposal.note && <p>{proposal.note}</p>}
                {proposal.canDecide ? (
                  <form
                    action={decideAreaProposal}
                    className="area-state-choice"
                  >
                    <input type="hidden" name="meeting" value={meeting} />
                    <input type="hidden" name="team" value={team} />
                    <input type="hidden" name="task" value={proposal.id} />
                    <SubmitButton
                      name="decision"
                      value="accept"
                      variant="outline"
                    >
                      Aceptar
                    </SubmitButton>
                    <SubmitButton
                      name="decision"
                      value="reject"
                      variant="outline"
                    >
                      Rechazar
                    </SubmitButton>
                  </form>
                ) : (
                  <p className="muted">
                    {proposal.mine ? "Enviada por vos · " : ""}en espera del
                    Responsable del equipo
                  </p>
                )}
              </li>
            ))}
          </ul>
          {canPropose && (
            <details>
              <summary>Proponer una tarea</summary>
              <SideForm action={proposeAreaTask} className="auth-form">
                <input type="hidden" name="meeting" value={meeting} />
                <input type="hidden" name="team" value={team} />
                <label className="field">
                  Tarea
                  <input name="title" required maxLength={120} />
                </label>
                <label className="field">
                  Nota (opcional)
                  <textarea name="note" maxLength={1000} rows={3} />
                </label>
                <label className="check-row">
                  <input type="checkbox" name="required" defaultChecked />
                  <span>Necesaria</span>
                </label>
                <SubmitButton variant="outline">Enviar propuesta</SubmitButton>
              </SideForm>
              <details className="page-help">
                <summary>Cómo funciona</summary>
                <p className="muted">
                  Queda como propuesta hasta que el Responsable del equipo la
                  acepte; no cuenta para la cobertura ni avisa a nadie.
                </p>
              </details>
            </details>
          )}
        </section>
      )}
    </>
  );
}
