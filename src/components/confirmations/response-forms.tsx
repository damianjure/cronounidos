import { DeclineForm } from "@/components/confirmations/decline-form";
import { SubmitButton } from "@/components/submit-button";
import {
  expectedRows,
  topActionRows,
  type ConfirmationRow,
} from "@/lib/confirmations/model";
import { OverflowMenu } from "@/components/overflow-menu";
import { respondAssignments } from "@/app/(interno)/confirmaciones/actions";

// «Aún no lo sé»: only on the assigned person's own card. It is not an answer
// yet, so the assignment keeps counting as pending (see `isWaiting`).
function UnsureButton({ current }: { current: boolean }) {
  return current ? (
    <button
      type="button"
      className="button button-outline"
      disabled
      aria-label="Estado actual: Aún no lo sé"
    >
      ? Aún no lo sé
    </button>
  ) : (
    <SubmitButton name="status" value="unsure" variant="outline">
      Aún no lo sé
    </SubmitButton>
  );
}

export function ResponseForm({
  meetingId,
  personId,
  rows,
  showAll = false,
  volver,
  allowUnsure = false,
  compact = false,
}: {
  meetingId: string;
  personId: string;
  rows: ConfirmationRow[];
  showAll?: boolean;
  /** Where to land after answering; omitted keeps the legacy page. */
  volver?: "respuestas" | "personas";
  /** Offer «Aún no lo sé» (the person's own card only). */
  allowUnsure?: boolean;
  /** Phone card: «Confirmar» is the main button and the three share one row. */
  compact?: boolean;
}) {
  const hidden = (
    <>
      {showAll && <input type="hidden" name="ver" value="todos" />}
      {volver && <input type="hidden" name="volver" value={volver} />}
      <input type="hidden" name="meetingId" value={meetingId} />
      <input type="hidden" name="personId" value={personId} />
      <input
        type="hidden"
        name="expected"
        value={JSON.stringify(expectedRows(rows))}
      />
    </>
  );
  const status = rows[0]?.status;
  const lastEvent = rows[0]?.history.at(-1);
  const revertsLastResponse =
    lastEvent &&
    lastEvent.status === status &&
    lastEvent.previousStatus === "pending";
  return (
    <div className={compact ? "request-actions" : "editor-toolbar"}>
      <form action={respondAssignments} className="editor-toolbar">
        {hidden}
        {status === "confirmed" ? (
          <button
            type="button"
            className="button button-outline"
            disabled
            aria-label="Estado actual: Confirmado"
          >
            ✓ Confirmado
          </button>
        ) : (
          <SubmitButton
            name="status"
            value="confirmed"
            variant={compact ? "default" : "outline"}
          >
            Confirmar
          </SubmitButton>
        )}
        {allowUnsure && <UnsureButton current={status === "unsure"} />}
        {status !== "pending" && (
          <SubmitButton name="status" value="pending" variant="outline">
            {revertsLastResponse ? "Deshacer" : "Volver a pendiente"}
          </SubmitButton>
        )}
      </form>
      {/* The reason is optional; when there is none, leaders read «Sin motivo». */}
      {status === "unavailable" ? (
        <button
          type="button"
          className="button button-outline"
          disabled
          aria-label="Estado actual: No disponible"
        >
          No disponible
        </button>
      ) : (
        <DeclineForm hidden={hidden} />
      )}
    </div>
  );
}

// One set of answers per person, covering every assignment they have in the
// meeting. The less common ones live in the menu.
// E18 T14 (S12): the meeting post is confirmed once; specific activities are
// answered one by one. Only when a person has both kinds does the top action
// cover the meeting posts alone.
export function PersonActions({
  meetingId,
  person,
  showAll,
  volver,
  hideOverflow = false,
  allowUnsure = false,
  compact = false,
}: {
  meetingId: string;
  person: { personId: string; name: string; rows: ConfirmationRow[] };
  showAll: boolean;
  volver?: "respuestas" | "personas";
  hideOverflow?: boolean;
  /** Offer «Aún no lo sé» (the person's own card only). */
  allowUnsure?: boolean;
  /** Phone card: «Confirmar» is the main button and the three share one row. */
  compact?: boolean;
}) {
  const scoped = topActionRows(person.rows);
  const hidden = (
    <>
      {showAll && <input type="hidden" name="ver" value="todos" />}
      {volver && <input type="hidden" name="volver" value={volver} />}
      <input type="hidden" name="meetingId" value={meetingId} />
      <input type="hidden" name="personId" value={person.personId} />
      <input
        type="hidden"
        name="expected"
        value={JSON.stringify(expectedRows(scoped))}
      />
    </>
  );
  const single = scoped.length === 1 ? scoped[0] : null;
  const lastEvent = single?.history.at(-1);
  const canUndo =
    single &&
    single.status !== "pending" &&
    lastEvent &&
    lastEvent.status === single.status &&
    lastEvent.previousStatus === "pending";
  return (
    <div className={compact ? "request-actions" : "person-actions"}>
      <form action={respondAssignments} className="editor-toolbar">
        {hidden}
        {scoped.every((row) => row.status === "confirmed") ? (
          <button
            type="button"
            className="button button-outline"
            disabled
            aria-label="Estado actual: Confirmado"
          >
            ✓ Confirmado
          </button>
        ) : (
          <SubmitButton
            name="status"
            value="confirmed"
            variant={compact ? "default" : "outline"}
          >
            Confirmar
          </SubmitButton>
        )}
        {allowUnsure && (
          <UnsureButton current={scoped.every((r) => r.status === "unsure")} />
        )}
        {canUndo && (
          <SubmitButton name="status" value="pending" variant="outline">
            Deshacer
          </SubmitButton>
        )}
      </form>
      {/* Declining always carries a reason the leader can read. */}
      {scoped.every((row) => row.status === "unavailable") ? (
        <button
          type="button"
          className="button button-outline"
          disabled
          aria-label="Estado actual: No disponible"
        >
          No disponible
        </button>
      ) : (
        <DeclineForm hidden={hidden} />
      )}
      {!hideOverflow && (
        <OverflowMenu label={`Más opciones de ${person.name}`}>
          <form action={respondAssignments}>
            {hidden}
            <SubmitButton name="status" value="pending" variant="ghost">
              Volver a pendiente
            </SubmitButton>
          </form>
        </OverflowMenu>
      )}
    </div>
  );
}

export function activitiesLabel(count: number) {
  return `${count} ${count === 1 ? "actividad" : "actividades"}`;
}
export function rolesLabel(rows: ConfirmationRow[]) {
  const names = [
    ...new Set(rows.map((row) => row.roleName ?? row.teamName).filter(Boolean)),
  ];
  return names.length ? names.join(", ") : "Sin rol";
}
