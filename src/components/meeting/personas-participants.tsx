import { EmptyState } from "@/components/empty-state";
import { OverflowMenu } from "@/components/overflow-menu";
import { ParticipantTarget } from "@/components/participant-target";
import { ReferentPicker } from "@/components/meeting/referent-picker";
import { SubmitButton } from "@/components/submit-button";
import { STATUS_LABEL, participantCoverage } from "@/lib/program/participants";
import type { ParticipantsBoard } from "@/lib/staffing/participants-board";
import {
  addParticipant,
  confirmParticipant,
  createGroup,
  removeParticipant,
} from "@/lib/participant-actions";
import { BackField, type Back } from "./personas-back";

const sameText = (a: string, b: string) =>
  a.trim().localeCompare(b.trim(), "es", { sensitivity: "base" }) === 0;

/**
 * People and groups that take part in each activity without being a team post:
 * add, answer on their behalf (when allowed) and remove.
 */
export function PersonasParticipants({
  id,
  board,
  back,
}: {
  id: string;
  board: ParticipantsBoard;
  back?: Back;
}) {
  const { rows, blocks, groups, people } = board;
  const summary = participantCoverage(rows);
  const blockName = (key: string) =>
    blocks.find((b) => b.client_key === key)?.name ?? "Bloque";
  const hidden = (participantId: string, version: number) => (
    <>
      <input type="hidden" name="meetingId" value={id} />
      <BackField back={back} />
      <input type="hidden" name="participantId" value={participantId} />
      <input type="hidden" name="expectedVersion" value={version} />
    </>
  );
  return (
    <>
      <details className="page-help">
        <summary>Cómo cuentan en la cobertura</summary>
        <p>
          Cada participante o grupo cuenta como un puesto requerido en la
          cobertura: {summary.confirmed}/{summary.total} confirmados. Los
          invitados de una vez no están acá: siguen en el editor.
        </p>
      </details>
      <section className="fold-block">
        <h2>En esta reunión</h2>
        {!rows.length && <EmptyState title="Todavía no hay participantes" />}
        <ul className="position-list">
          {rows.map((r) => {
            const name =
              r.kind === "group" ? r.label : (r.personName ?? "Persona");
            return (
              <li key={r.id}>
                <article className="position-card" aria-label={name}>
                  <div className="position-head">
                    <h3>{name}</h3>
                    <span className="pill" data-state={r.status}>
                      {r.status === "confirmed" && (
                        <span aria-hidden="true">✓ </span>
                      )}
                      {STATUS_LABEL[r.status]}
                    </span>
                  </div>
                  <p className="muted">
                    {blockName(r.blockKey)}
                    {r.kind === "person" &&
                    r.function &&
                    !sameText(r.function, blockName(r.blockKey))
                      ? ` · ${r.function}`
                      : ""}
                    {r.referentName ? ` · Referente: ${r.referentName}` : ""}
                    {r.confirmedBy ? ` · Respondió ${r.confirmedBy}` : ""}
                  </p>
                  {r.note && <p className="muted">Nota: {r.note}</p>}
                  {/* One line («Participación agregada») says nothing the
                    pill does not: the history shows from the second answer. */}
                  {r.history.length > 1 && (
                    <details>
                      <summary>Historial de respuestas</summary>
                      <ul>
                        {r.history.map((h, i) => (
                          <li key={i}>
                            {h.event === "baseline"
                              ? "Estado al activar el historial"
                              : h.event === "created"
                                ? "Participación agregada"
                                : "Respuesta guardada"}
                            {h.status ? ` · ${STATUS_LABEL[h.status]}` : ""}
                            {h.note ? ` · ${h.note}` : ""}
                            {" · "}
                            <time dateTime={h.at}>
                              {new Date(h.at).toLocaleString("es-AR", {
                                timeZone: "America/Argentina/Buenos_Aires",
                              })}
                            </time>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  {r.kind === "person" && r.hasAccount === false && (
                    <p className="muted">
                      Sin cuenta: confirma el Coordinador de reunión.
                    </p>
                  )}
                  {r.canConfirm && (
                    <form
                      action={confirmParticipant}
                      className="editor-toolbar"
                    >
                      {hidden(r.id, r.version)}
                      <label className="field">
                        Nota (opcional)
                        <input
                          name="note"
                          maxLength={200}
                          defaultValue={r.note ?? ""}
                        />
                      </label>
                      <SubmitButton name="status" value="confirmed">
                        Confirmar
                      </SubmitButton>
                      <SubmitButton
                        name="status"
                        value="unavailable"
                        variant="outline"
                      >
                        No puede
                      </SubmitButton>
                    </form>
                  )}
                  {r.canRemove && (
                    <OverflowMenu label={`Más opciones de ${name}`}>
                      <form action={removeParticipant}>
                        {hidden(r.id, r.version)}
                        <SubmitButton variant="outline">Quitar</SubmitButton>
                      </form>
                    </OverflowMenu>
                  )}
                </article>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="fold-block">
        <h2>Agregar al bloque</h2>
        <form action={addParticipant} className="auth-form">
          <input type="hidden" name="meetingId" value={id} />
          <BackField back={back} />
          <label className="field">
            Bloque
            <select name="blockKey" required>
              {blocks.map((b) => (
                <option key={b.client_key} value={b.client_key}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <ParticipantTarget
            people={people.map((p) => ({
              id: p.id,
              label: `${p.first_name} ${p.last_name}`,
            }))}
            groups={groups.map((g) => ({ id: g.id, label: g.name }))}
          />
        </form>
        <details>
          <summary>Crear un grupo (coro, quinteto…)</summary>
          <form action={createGroup} className="auth-form">
            <input type="hidden" name="meetingId" value={id} />
            <BackField back={back} />
            <label className="field">
              Nombre
              <input name="name" maxLength={80} required />
            </label>
            <ReferentPicker
              people={people.map((p) => ({
                id: p.id,
                label: `${p.first_name} ${p.last_name}`,
              }))}
            />
            <SubmitButton variant="outline">Crear grupo</SubmitButton>
          </form>
        </details>
      </section>
    </>
  );
}
