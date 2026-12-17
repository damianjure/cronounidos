import { ActionForm } from "@/components/action-form";
import { AssignmentNoteForm } from "@/components/confirmations/assignment-note-form";
import { SubmitButton } from "@/components/submit-button";
import { Field } from "@/components/ui/field";
import {
  RequiredLabel,
  RequiredLegend,
  RequiredMark,
} from "@/components/ui/required";
import { confirmationLabels } from "@/lib/confirmations/model";
import { countsState, countStatuses } from "@/lib/program/participants";
import type { PositionsBoard } from "@/lib/staffing/board";
import { replaceBlockPerson } from "@/lib/staffing-actions";
import { FoldPanel } from "./fold-panel";
import { BackField, type Back } from "./personas-back";

/** Who leads each activity, with the draft replacement. */
export function PositionsLeaders({
  id,
  board,
  back,
  style,
  folded = false,
  row = false,
  asking,
  activityId,
}: {
  asking?: Map<string, string>;
  id: string;
  board: PositionsBoard;
  back?: Back;
  style?: React.CSSProperties;
  /** Personas: a closed row that says how many are not confirmed. */
  folded?: boolean;
  /** Personas: the closed row goes inside the list card of accesses. */
  row?: boolean;
  /** The assignment a conflict link points to. */
  activityId?: string;
}) {
  const { view, blockPeople, unscopedPeople, unavailable, personLabel } = board;
  const counts = countStatuses(blockPeople.map((a) => a.status));
  const targetIndex = blockPeople.findIndex((a) => a.id === activityId);
  const body = (
    <>
      <details className="page-help">
        <summary>Cómo se guardan los cambios</summary>
        {view.closed ? (
          <p>
            Responsables finales de cada actividad. La reunión cerrada ya no
            admite reemplazos.
          </p>
        ) : (
          <p>
            Los reemplazos de actividades se guardan en el borrador. La persona
            publicada y su respuesta se conservan hasta que el Coordinador de
            reunión publique los cambios.
          </p>
        )}
      </details>
      <ul className="member-list">
        {blockPeople.map((a, index) => (
          <li
            key={a.id}
            id={index === targetIndex ? `actividad-${a.id}` : undefined}
          >
            <h3>
              {a.personName} · {a.roleName}
            </h3>
            <p>{asking?.get(a.id) ?? confirmationLabels[a.status]}</p>
            {a.note && <p className="muted">Nota: {a.note}</p>}
            {!view.closed && (
              <AssignmentNoteForm
                meetingId={id}
                assignmentId={a.id}
                note={a.note}
                back={back ?? "personas"}
              />
            )}
            {!view.closed && (
              <details>
                <summary>Proponer reemplazo en borrador</summary>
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
                                .flatMap((t) => t.people)
                          ).map((p) => [p.id, p]),
                        ).values(),
                      ]
                        .filter((p) => p.id !== a.personId)
                        .sort(
                          (x, y) =>
                            Number(unavailable.has(x.id)) -
                            Number(unavailable.has(y.id)),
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
                      <input
                        name="unavailableReason"
                        maxLength={300}
                        {...attrs}
                      />
                    )}
                  </Field>
                  <label>
                    <input type="checkbox" name="ack" value="yes" required />{" "}
                    Confirmo el reemplazo en borrador; no transfiere
                    confirmación.
                    <RequiredMark />
                  </label>
                  <SubmitButton>Proponer reemplazo</SubmitButton>
                </ActionForm>
              </details>
            )}
          </li>
        ))}
      </ul>
    </>
  );
  if (folded)
    return (
      <FoldPanel
        id="responsables-actividades"
        title="Responsables de actividades"
        row={row}
        open={targetIndex >= 0}
        tone={
          !counts.total
            ? "neutral"
            : counts.confirmed < counts.total
              ? "pending"
              : "success"
        }
        state={countsState(counts, "ninguno")}
      >
        {body}
      </FoldPanel>
    );
  return (
    <section className="panel" id="responsables-actividades" style={style}>
      <h2>Responsables de actividades</h2>
      {body}
    </section>
  );
}
