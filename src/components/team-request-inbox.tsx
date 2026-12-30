"use client";
import { useActionState } from "react";
import { resolveTeamRequest } from "@/app/(interno)/team-request-actions";
import type {
  JoinRequestToAnswer,
  TeamRequestInboxData,
  TeamRequestRow,
} from "@/lib/team-request-inbox";
import { SubmitButton } from "@/components/submit-button";
/** Aprobar / Rechazar, the same in Equipo, Personas and the Bandeja. */
function Answer({
  row,
  bandeja = false,
  lead = true,
}: {
  row: { id: string; personName: string; teamName: string };
  /** Answered from the Bandeja: the list says it was done. */
  bandeja?: boolean;
  /** Whether «Aprobar» is the solid button of the screen. */
  lead?: boolean;
}) {
  const [state, action, pending] = useActionState(resolveTeamRequest, {});
  return (
    <>
      <form
        className={bandeja ? "editor-toolbar" : undefined}
        action={action}
        aria-label={`Resolver solicitud de ${row.personName} para ${row.teamName}`}
        aria-busy={pending}
      >
        <input type="hidden" name="request" value={row.id} />
        {bandeja && <input type="hidden" name="volver" value="bandeja" />}
        <SubmitButton
          name="decision"
          value="approve"
          disabled={!!state.success}
          variant={lead ? undefined : "outline"}
          pendingText="Aprobando…"
        >
          Aprobar
        </SubmitButton>{" "}
        <SubmitButton
          name="decision"
          value="reject"
          disabled={!!state.success}
          variant="outline"
          pendingText="Rechazando…"
        >
          Rechazar
        </SubmitButton>
      </form>
      {state.error && (
        <p role="alert" className="notice error">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="notice">
          {state.success}
        </p>
      )}
    </>
  );
}
function RequestControls({ row }: { row: TeamRequestRow }) {
  return (
    <li>
      <strong>{row.personName}</strong>
      <p>{row.teamName}</p>
      {row.note ? <p className="muted">Nota: {row.note}</p> : null}
      <Answer row={row} />
    </li>
  );
}
/** One request to join, answered in Bandeja › Responder. */
export function JoinRequestCard({
  request,
  lead,
}: {
  request: JoinRequestToAnswer;
  lead?: boolean;
}) {
  const { personName, teamName, askedBy, note } = request;
  return (
    <section
      className="panel notice-decide"
      aria-labelledby={`sumarse-${request.id}`}
    >
      <h2 id={`sumarse-${request.id}`}>
        {askedBy
          ? `${askedBy} pide sumar a ${personName} a ${teamName}`
          : `${personName} quiere sumarse a ${teamName}`}
      </h2>
      {note && <p className="muted">«{note}»</p>}
      <Answer row={request} bandeja lead={lead} />
    </section>
  );
}
export function TeamRequestInbox({ rows, error }: TeamRequestInboxData) {
  return (
    <section className="panel" aria-labelledby="team-requests-title">
      <h2 id="team-requests-title">Solicitudes para sumarse a equipos</h2>
      {error ? (
        <p role="alert" className="notice error">
          {error}
        </p>
      ) : rows.length === 0 ? (
        <p className="muted">No hay solicitudes pendientes.</p>
      ) : (
        <ul className="member-list">
          {rows.map((row) => (
            <RequestControls key={row.id} row={row} />
          ))}
        </ul>
      )}
    </section>
  );
}
