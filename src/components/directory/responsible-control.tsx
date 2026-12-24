import { ConfirmForm } from "@/components/confirm-form";
import { SubmitButton } from "@/components/submit-button";
import { setTeamResponsibleForPerson } from "@/app/(interno)/personas/actions";

/**
 * «Hacer responsable» in the member's sheet. Naming is a proposal the person
 * accepts (never a silent appointment); without an active account there is no one
 * to propose to, so the button is off and says why. While the proposal waits for
 * an answer it says so instead of offering to send it again. The page shows it
 * only where the database says this viewer may name (Administración; Programa
 * where the team has no Responsable).
 */
export function ResponsibleControl({
  teamId,
  personId,
  teamName,
  isResponsible,
  hasAccount,
  proposed = false,
}: {
  teamId: string;
  personId: string;
  teamName: string;
  isResponsible: boolean;
  hasAccount: boolean;
  proposed?: boolean;
}) {
  const ids = (
    <>
      <input type="hidden" name="teamId" value={teamId} />
      <input type="hidden" name="personId" value={personId} />
    </>
  );
  if (isResponsible)
    return (
      <ConfirmForm
        action={setTeamResponsibleForPerson}
        confirm={{
          title: "¿Quitar como responsable?",
          description: `Deja de ser responsable de ${teamName}. Sigue siendo integrante.`,
          confirmLabel: "Quitar como responsable",
        }}
      >
        {ids}
        <SubmitButton variant="ghost">Quitar como responsable</SubmitButton>
      </ConfirmForm>
    );
  if (proposed)
    return (
      <p className="muted">
        Propuesta enviada para ser responsable. Falta que la acepte.
      </p>
    );
  if (!hasAccount)
    return (
      <div>
        <button type="button" disabled aria-describedby={`resp-${personId}`}>
          Hacer responsable
        </button>
        <p id={`resp-${personId}`} className="muted">
          No tiene cuenta activa: primero tiene que entrar a la app.
        </p>
      </div>
    );
  return (
    <form action={setTeamResponsibleForPerson}>
      {ids}
      <input type="hidden" name="enabled" value="on" />
      <SubmitButton>Hacer responsable</SubmitButton>
      <p className="muted">
        Le llega una propuesta. Es responsable cuando la acepta.
      </p>
    </form>
  );
}
