import { AnswerButton } from "@/components/confirmations/answer-button";
import {
  answerDetail,
  type AnsweredMeeting,
} from "@/components/confirmations/answer-detail";
import { SubmitButton } from "@/components/submit-button";
import {
  expectedRows,
  postNames,
  topActionRows,
  type ConfirmationRow,
} from "@/lib/confirmations/model";
import { OverflowMenu } from "@/components/overflow-menu";
import { respondAssignments } from "@/lib/confirmation-actions";

/** «Aún no lo sé»: only on one's own turn that has no answer yet. */
function Unsure({
  hidden,
  detail,
}: {
  hidden: React.ReactNode;
  detail: React.ReactNode;
}) {
  return (
    <form action={respondAssignments}>
      {hidden}
      <AnswerButton status="unsure" variant="text" detail={detail}>
        Aún no lo sé
      </AnswerButton>
    </form>
  );
}

export function ResponseForm({
  meetingId,
  personId,
  rows,
  showAll = false,
  volver,
  compact = false,
  primary = true,
  noticeId,
  meeting,
}: {
  meetingId: string;
  noticeId?: string;
  meeting?: AnsweredMeeting;
  personId: string;
  rows: ConfirmationRow[];
  showAll?: boolean;
  /** Where to land after answering; omitted keeps the legacy page. */
  volver?: "respuestas" | "personas";
  /** Phone card: «Confirmar» is the solid button. */
  compact?: boolean;
  /** False when another card already has the solid «Confirmar» (one per screen). */
  primary?: boolean;
}) {
  const detail = answerDetail(meeting, postNames(rows));
  const hidden = (
    <>
      {showAll && <input type="hidden" name="ver" value="todos" />}
      {volver && <input type="hidden" name="volver" value={volver} />}
      {noticeId && <input type="hidden" name="noticeId" value={noticeId} />}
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
    <div
      className={`${compact ? "request-actions" : "editor-toolbar"} answer-stack`}
    >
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
          <AnswerButton
            status="confirmed"
            detail={detail}
            who={compact ? undefined : rows[0]?.personName}
            variant={compact && primary ? "default" : "outline"}
          >
            Confirmar
          </AnswerButton>
        )}
      </form>
      {status === "unavailable" ? (
        <button
          type="button"
          className="button button-outline"
          disabled
          aria-label="Estado actual: No puedo"
        >
          No puedo
        </button>
      ) : (
        <form action={respondAssignments}>
          {hidden}
          <AnswerButton
            status="unavailable"
            detail={detail}
            who={compact ? undefined : rows[0]?.personName}
            variant="outline"
          >
            No puedo
          </AnswerButton>
        </form>
      )}
      {compact && status === "pending" && (
        <Unsure hidden={hidden} detail={detail} />
      )}
      {status !== "pending" && !(compact && status === "unsure") && (
        <form action={respondAssignments}>
          {hidden}
          <SubmitButton name="status" value="pending" variant="outline">
            {revertsLastResponse ? "Deshacer" : "Volver a pendiente"}
          </SubmitButton>
        </form>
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
  compact = false,
  primary = true,
  noticeId,
  meeting,
}: {
  meetingId: string;
  noticeId?: string;
  meeting?: AnsweredMeeting;
  person: { personId: string; name: string; rows: ConfirmationRow[] };
  showAll: boolean;
  volver?: "respuestas" | "personas";
  hideOverflow?: boolean;
  /** Phone card: «Confirmar» is the solid button. */
  compact?: boolean;
  /** False when another card already has the solid «Confirmar» (one per screen). */
  primary?: boolean;
}) {
  const scoped = topActionRows(person.rows);
  const detail = answerDetail(meeting, postNames(scoped));
  const hidden = (
    <>
      {showAll && <input type="hidden" name="ver" value="todos" />}
      {volver && <input type="hidden" name="volver" value={volver} />}
      {noticeId && <input type="hidden" name="noticeId" value={noticeId} />}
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
    !(compact && single.status === "unsure") &&
    lastEvent &&
    lastEvent.status === single.status &&
    lastEvent.previousStatus === "pending";
  return (
    <div
      className={`${compact ? "request-actions" : "person-actions"} answer-stack`}
    >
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
          <AnswerButton
            status="confirmed"
            detail={detail}
            who={compact ? undefined : person.name}
            variant={compact && primary ? "default" : "outline"}
          >
            Confirmar
          </AnswerButton>
        )}
      </form>
      {scoped.every((row) => row.status === "unavailable") ? (
        <button
          type="button"
          className="button button-outline"
          disabled
          aria-label="Estado actual: No puedo"
        >
          No puedo
        </button>
      ) : (
        <form action={respondAssignments}>
          {hidden}
          <AnswerButton
            status="unavailable"
            detail={detail}
            who={compact ? undefined : person.name}
            variant="outline"
          >
            No puedo
          </AnswerButton>
        </form>
      )}
      {compact && scoped.every((row) => row.status === "pending") && (
        <Unsure hidden={hidden} detail={detail} />
      )}
      {canUndo && (
        <form action={respondAssignments}>
          {hidden}
          <SubmitButton name="status" value="pending" variant="outline">
            Deshacer
          </SubmitButton>
        </form>
      )}
      {!hideOverflow && (
        <OverflowMenu label={`Más acciones de ${person.name}`}>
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

export function rolesLabel(rows: ConfirmationRow[]) {
  const names = [
    ...new Set(rows.map((row) => row.roleName ?? row.teamName).filter(Boolean)),
  ];
  return names.length ? names.join(", ") : "Sin función";
}
