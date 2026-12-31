import { KeepForm } from "@/components/keep-form";
import { SubmitButton } from "@/components/submit-button";
import { liveReplacementLabel } from "@/lib/live/replacements";
import type { PositionsBoard } from "@/lib/staffing/board";
import { liveReplacement } from "@/lib/staffing-actions";
import { AssignPicker } from "./assign-picker";
import { FoldPanel } from "./fold-panel";
import { BackField, type Back } from "./personas-back";

/** Replacements asked during the meeting: propose, record by hand, undo. */
export function PositionsReplacements({
  id,
  board,
  back,
  folded = false,
  open = false,
}: {
  id: string;
  board: PositionsBoard;
  back?: Back;
  /** Personas: a closed row that says how many are open. */
  folded?: boolean;
  open?: boolean;
}) {
  const { view, replacements, positionLabel, staffNames } = board;
  if (!replacements.length && view.closed) return null;
  const operation = (name: string, target: string) => (
    <>
      <input name="meetingId" type="hidden" value={id} />
      <BackField back={back} />
      <input name="operation" type="hidden" value={name} />
      <input name="target" type="hidden" value={target} />
    </>
  );
  const unresolved = replacements.filter(
    (r) => r.status === "needed" || r.status === "proposed",
  ).length;
  const requestOptions = view.teams.flatMap((team) =>
    team.positions.flatMap(({ assignment, id, role, index }) =>
      assignment && assignment.status !== "unavailable"
        ? [
            {
              id,
              assignment,
              label: `${team.name} · ${role} ${index} · ${assignment.personName}`,
            },
          ]
        : [],
    ),
  );
  const body = (
    <>
      {!replacements.length && <p>Sin pedidos de reemplazo abiertos.</p>}
      <details className="page-help">
        <summary>Cómo funcionan los reemplazos</summary>
        <p>
          Si alguien no puede seguir, su puesto queda sin cubrir hasta que otra
          persona acepte. Se propone a una por vez; si no tiene cuenta, registrá
          el reemplazo a mano.
        </p>
      </details>
      <ul className="member-list">
        {replacements.map((r) => {
          return (
            <li key={r.id}>
              <h3>
                {positionLabel.get(r.position_id) ?? "Puesto"} ·{" "}
                {liveReplacementLabel(r.status, r.manual)}
              </h3>
              <p>
                Persona original: {staffNames.get(r.original_person_id) ?? "—"}
                {r.proposed_person_id
                  ? ` · Reemplazo: ${staffNames.get(r.proposed_person_id) ?? "—"}`
                  : ""}
                {r.reason ? ` · Motivo: ${r.reason}` : ""}
              </p>
              {r.status === "needed" && !view.closed && (
                <KeepForm
                  action={liveReplacement}
                  className="auth-form replace-pick"
                >
                  <input name="meetingId" type="hidden" value={id} />
                  <BackField back={back} />
                  <input name="target" type="hidden" value={r.id} />
                  <AssignPicker
                    idPrefix={`reemplazo-${r.id}`}
                    unchecked={board.unchecked(r.team_id)}
                    groups={board
                      .assignGroups(r.team_id, r.position_id)
                      .map((group) => ({
                        ...group,
                        people: group.people.filter(
                          (x) => x.id !== r.original_person_id,
                        ),
                      }))
                      .filter((group) => group.people.length > 0)}
                    choices={[
                      {
                        value: "propose",
                        label: "Proponer a",
                        named: true,
                      },
                      {
                        value: "record",
                        label: "Registrar sin cuenta",
                        variant: "outline",
                      },
                    ]}
                  />
                </KeepForm>
              )}
              {!view.closed && (
                <div className="row-actions">
                  {r.status === "proposed" && (
                    <form action={liveReplacement} className="auth-form">
                      {operation("cancel", r.id)}
                      <SubmitButton>Cancelar propuesta</SubmitButton>
                    </form>
                  )}
                  <form action={liveReplacement} className="auth-form">
                    {operation("return", r.id)}
                    <SubmitButton variant="outline">
                      {r.status === "accepted"
                        ? "La persona original vuelve"
                        : "Ya no necesita reemplazo"}
                    </SubmitButton>
                  </form>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!view.closed && (
        <details className="fold-form" open={open && !replacements.length}>
          <summary>Pedir reemplazo de un puesto</summary>
          {requestOptions.length ? (
            <KeepForm action={liveReplacement} className="auth-form">
              <input name="meetingId" type="hidden" value={id} />
              <BackField back={back} />
              <input name="operation" type="hidden" value="request" />
              <label className="field">
                <span>Puesto</span>
                <select name="target" required defaultValue="">
                  <option value="" disabled>
                    Elegí un puesto asignado
                  </option>
                  {requestOptions.map(({ id, assignment, label }) => (
                    <option key={id} value={assignment.id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Motivo (opcional)</span>
                <input name="reason" maxLength={300} />
              </label>
              <SubmitButton>Necesita reemplazo</SubmitButton>
            </KeepForm>
          ) : (
            <p>No hay puestos asignados disponibles para pedir un reemplazo.</p>
          )}
        </details>
      )}
    </>
  );
  if (folded)
    return (
      <FoldPanel
        id="reemplazos"
        title="Reemplazos"
        open={open}
        tone={unresolved ? "warn" : "ok"}
        state={
          unresolved
            ? `${unresolved} ${unresolved === 1 ? "abierto" : "abiertos"}`
            : "ninguno abierto"
        }
      >
        {body}
      </FoldPanel>
    );
  return (
    <section className="panel" id="reemplazos">
      <h2>Reemplazos durante la reunión</h2>
      {body}
    </section>
  );
}
