import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { Field } from "@/components/ui/field";
import {
  RequiredLabel,
  RequiredLegend,
  RequiredMark,
} from "@/components/ui/required";
import type { PositionsBoard } from "@/lib/staffing/board";
import { replaceBlockPerson } from "@/lib/staffing-actions";
import { BackField, type Back } from "./personas-back";

/** The draft replacement of whoever is in charge of an activity. */
export function ActivityReplace({
  id,
  board,
  assignment: a,
  back,
}: {
  id: string;
  board: PositionsBoard;
  assignment: PositionsBoard["blockPeople"][number];
  back?: Back;
}) {
  const { view, unscopedPeople, unavailable, personLabel } = board;
  return (
    <ActionForm action={replaceBlockPerson} className="auth-form">
      <RequiredLegend />
      <input name="meetingId" type="hidden" value={id} />
      <BackField back={back} />
      <input name="assignmentId" type="hidden" value={a.id} />
      <input name="version" type="hidden" value={view.version} />
      <label className="field">
        <RequiredLabel>Nueva persona</RequiredLabel>
        <select name="personId" defaultValue="" required>
          <option value="" disabled>
            Elegir persona
          </option>
          {[
            ...new Map(
              (a.teamId === null
                ? unscopedPeople
                : view.teams
                    .filter((t) => t.id === a.teamId)
                    .flatMap(board.teamPeople)
              ).map((p) => [p.id, p]),
            ).values(),
          ]
            .filter((p) => p.id !== a.personId)
            .sort(
              (x, y) =>
                Number(unavailable.has(x.id)) - Number(unavailable.has(y.id)),
            )
            .map((p) => (
              <option key={p.id} value={p.id}>
                {personLabel(p, a.teamId)}
              </option>
            ))}
        </select>
      </label>
      <Field
        id={`motivo-${a.id}`}
        label="Motivo, si la persona marcó que no está disponible ese día"
        hint="Queda registrado para Coordinación. Entre 3 y 300 caracteres."
      >
        {(attrs) => (
          <input name="unavailableReason" maxLength={300} {...attrs} />
        )}
      </Field>
      <label>
        <input type="checkbox" name="ack" value="yes" required /> Confirmo el
        reemplazo en borrador; no transfiere confirmación.
        <RequiredMark />
      </label>
      <SubmitButton>Proponer reemplazo</SubmitButton>
    </ActionForm>
  );
}
