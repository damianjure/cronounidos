import { KeepForm } from "@/components/keep-form";
import { EmptyState } from "@/components/empty-state";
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

const TZ = "America/Argentina/Buenos_Aires";
// Owner, 08/12/2026: a symbol per state for when the words do not fit.
const STATUS_ICON = {
  pending: "⚠︎",
  confirmed: "✓",
  unavailable: "✕",
} as const;
const STATUS_TONE = {
  pending: "warn",
  confirmed: "ok",
  unavailable: "bad",
} as const;
const shortDate = (at: string) =>
  new Date(at)
    .toLocaleString("es-AR", {
      timeZone: TZ,
      day: "numeric",
      month: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
    .replace(", ", " ");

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
  // Same order as the program, so the list reads like the meeting.
  const order = (key: string) => {
    const i = blocks.findIndex((b) => b.client_key === key);
    return i < 0 ? blocks.length : i;
  };
  const ordered = [...rows].sort(
    (a, b) => order(a.blockKey) - order(b.blockKey),
  );
  const blockName = (key: string) =>
    blocks.find((b) => b.client_key === key)?.name ?? "Actividad";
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
          invitados por única vez no están acá: se cargan en el programa.
        </p>
      </details>
      <section className="fold-block">
        <h2>En esta reunión</h2>
        {!rows.length && <EmptyState title="Todavía no hay participantes" />}
        <ul className="participant-list">
          {ordered.map((r) => {
            const name =
              r.kind === "group" ? r.label : (r.personName ?? "Persona");
            const block = blocks.find((b) => b.client_key === r.blockKey);
            const formId = `participant-${r.id}`;
            const answered = [...r.history]
              .reverse()
              .find((h) => h.event === "responded");
            const who = [
              name,
              r.kind === "person" &&
              r.function &&
              !sameText(r.function, blockName(r.blockKey))
                ? r.function
                : null,
              r.referentName ? `Ref.: ${r.referentName}` : null,
              r.kind === "person" && r.hasAccount === false
                ? "sin cuenta"
                : null,
            ]
              .filter(Boolean)
              .join(" · ");
            const change =
              r.status === "confirmed" ? "unavailable" : "confirmed";
            return (
              <li key={r.id}>
                <details className="participant-row" aria-label={name}>
                  <summary>
                    <span className="participant-when">
                      {block?.start && (
                        <>
                          <time>{block.start}</time>{" "}
                        </>
                      )}
                      <strong className="participant-role">
                        {blockName(r.blockKey)}
                      </strong>
                    </span>
                    <span className="participant-who">
                      <span>{who}</span>
                      <span
                        className="st"
                        data-state={r.status}
                        data-tone={STATUS_TONE[r.status]}
                      >
                        <span className="pill-icon" aria-hidden="true">
                          {STATUS_ICON[r.status]}
                        </span>
                        <span className="pill-text">
                          {STATUS_LABEL[r.status]}
                        </span>
                      </span>
                    </span>
                  </summary>
                  <div className="participant-body">
                    {r.status !== "pending" && r.confirmedBy && (
                      <p className="muted">
                        {r.status === "confirmed" ? "Lo confirmó" : "Respondió"}{" "}
                        {r.confirmedBy}
                        {answered ? ` · ${shortDate(answered.at)}` : ""}
                      </p>
                    )}
                    {r.kind === "person" && r.hasAccount === false && (
                      <p className="muted">
                        Sin cuenta: confirma el Coordinador de reunión.
                      </p>
                    )}
                    {r.canConfirm && (
                      <form
                        id={formId}
                        action={confirmParticipant}
                        className="participant-answer"
                      >
                        {hidden(r.id, r.version)}
                        {r.status === "pending" ? (
                          <>
                            <p className="muted">
                              Responder por{" "}
                              {r.kind === "person" ? name.split(" ")[0] : name}
                            </p>
                            <SubmitButton
                              name="status"
                              value="confirmed"
                              variant="outline"
                            >
                              Confirmado
                            </SubmitButton>
                            <SubmitButton
                              name="status"
                              value="unavailable"
                              variant="outline"
                            >
                              No puede
                            </SubmitButton>
                          </>
                        ) : (
                          <SubmitButton
                            name="status"
                            value={change}
                            variant="outline"
                          >
                            Cambiar a «{STATUS_LABEL[change]}»
                          </SubmitButton>
                        )}
                      </form>
                    )}
                    {!r.canConfirm && r.note && (
                      <p className="muted">Nota: {r.note}</p>
                    )}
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
                                  timeZone: TZ,
                                })}
                              </time>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {(r.canConfirm || r.canRemove) && (
                      <div className="participant-foot">
                        {r.canConfirm && (
                          <details
                            className="participant-note"
                            open={r.note ? true : undefined}
                          >
                            <summary>Nota</summary>
                            <label className="field">
                              <span className="sr-only">
                                Nota (opcional, se guarda con la respuesta)
                              </span>
                              <input
                                form={formId}
                                name="note"
                                maxLength={200}
                                defaultValue={r.note ?? ""}
                              />
                            </label>
                          </details>
                        )}
                        {r.canRemove && (
                          <form action={removeParticipant}>
                            {hidden(r.id, r.version)}
                            <SubmitButton
                              variant="text"
                              className="participant-remove"
                            >
                              Quitar
                            </SubmitButton>
                          </form>
                        )}
                      </div>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="fold-block">
        <h2>Agregar a la actividad</h2>
        <KeepForm action={addParticipant} className="auth-form">
          <input type="hidden" name="meetingId" value={id} />
          <BackField back={back} />
          <label className="field">
            Actividad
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
        </KeepForm>
        <details>
          <summary>Crear un grupo (coro, quinteto…)</summary>
          <KeepForm action={createGroup} className="auth-form">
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
          </KeepForm>
        </details>
      </section>
    </>
  );
}
