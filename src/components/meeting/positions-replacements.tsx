import { SubmitButton } from "@/components/submit-button";
import type { PositionsBoard } from "@/lib/staffing/board";
import { liveReplacement } from "@/lib/staffing-actions";
import { FoldPanel } from "./fold-panel";
import { BackField, type Back } from "./personas-back";

type Candidates = { id: string; name: string }[];

function PersonSelect({
  label,
  people,
}: {
  label: string;
  people: Candidates;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <select name="personId" required defaultValue="">
        <option value="" disabled>
          Elegí una persona
        </option>
        {people.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Replacements asked during the meeting: propose, record by hand, undo. */
export function PositionsReplacements({
  id,
  board,
  back,
  folded = false,
}: {
  id: string;
  board: PositionsBoard;
  back?: Back;
  /** Personas: a closed row that says how many are open. */
  folded?: boolean;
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
  const open = replacements.filter(
    (r) => r.status === "needed" || r.status === "proposed",
  ).length;
  const body = (
    <>
      {!replacements.length && <p>Sin pedidos de reemplazo abiertos.</p>}
      <details className="page-help">
        <summary>Cómo funcionan los reemplazos</summary>
        <p>
          Si alguien no puede seguir, el puesto queda sin cubrir hasta que una
          persona concreta acepta. Una propuesta por vez; si la persona no tiene
          cuenta, registrá el reemplazo a mano.
        </p>
      </details>
      <ul className="member-list">
        {replacements.map((r) => {
          const candidates = (
            view.teams.find((t) => t.id === r.team_id)?.people ?? []
          ).filter((x) => x.id !== r.original_person_id);
          return (
            <li key={r.id}>
              <h3>
                {positionLabel.get(r.position_id) ?? "Puesto"} ·{" "}
                {r.status === "needed"
                  ? "Necesita reemplazo"
                  : r.status === "proposed"
                    ? "Propuesta pendiente"
                    : r.manual
                      ? "Reemplazo registrado a mano"
                      : "Reemplazo aceptado"}
              </h3>
              <p>
                Persona original: {staffNames.get(r.original_person_id) ?? "—"}
                {r.proposed_person_id
                  ? ` · Reemplazo: ${staffNames.get(r.proposed_person_id) ?? "—"}`
                  : ""}
                {r.reason ? ` · Motivo: ${r.reason}` : ""}
              </p>
              {!view.closed && (
                <div className="row-actions">
                  {r.status === "needed" && (
                    <>
                      <form action={liveReplacement} className="auth-form">
                        {operation("propose", r.id)}
                        <PersonSelect label="Proponer a" people={candidates} />
                        <SubmitButton>Proponer</SubmitButton>
                      </form>
                      <form action={liveReplacement} className="auth-form">
                        {operation("record", r.id)}
                        <PersonSelect
                          label="Registrar a mano (sin cuenta)"
                          people={candidates}
                        />
                        <SubmitButton>Registrar</SubmitButton>
                      </form>
                    </>
                  )}
                  {r.status === "proposed" && (
                    <form action={liveReplacement} className="auth-form">
                      {operation("cancel", r.id)}
                      <SubmitButton>Cancelar propuesta</SubmitButton>
                    </form>
                  )}
                  <form action={liveReplacement} className="auth-form">
                    {operation("return", r.id)}
                    <SubmitButton>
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
        <details className="fold-form">
          <summary>Pedir reemplazo de un puesto</summary>
          <form action={liveReplacement} className="auth-form">
            <input name="meetingId" type="hidden" value={id} />
            <BackField back={back} />
            <input name="operation" type="hidden" value="request" />
            <label className="field">
              <span>Puesto</span>
              <select name="target" required defaultValue="">
                <option value="" disabled>
                  Elegí un puesto asignado
                </option>
                {view.teams.flatMap((t) =>
                  t.positions
                    .filter(
                      (x) =>
                        x.assignment && x.assignment.status !== "unavailable",
                    )
                    .map((x) => (
                      <option key={x.id} value={x.assignment!.id}>
                        {t.name} · {x.role} {x.index} ·{" "}
                        {x.assignment!.personName}
                      </option>
                    )),
                )}
              </select>
            </label>
            <label className="field">
              <span>Motivo (opcional)</span>
              <input name="reason" maxLength={300} />
            </label>
            <SubmitButton>Necesita reemplazo</SubmitButton>
          </form>
        </details>
      )}
    </>
  );
  if (folded)
    return (
      <FoldPanel
        id="reemplazos"
        title="Reemplazos"
        tone={open ? "pending" : "success"}
        state={
          open
            ? `${open} ${open === 1 ? "abierto" : "abiertos"}`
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
