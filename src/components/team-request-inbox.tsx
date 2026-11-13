"use client";
import { useActionState } from "react";
import { resolveTeamRequest } from "@/app/(interno)/team-request-actions";
import type {
  TeamRequestInboxData,
  TeamRequestRow,
} from "@/lib/team-request-inbox";
import { SubmitButton } from "@/components/submit-button";
function RequestControls({ row }: { row: TeamRequestRow }) {
  const [state, action, pending] = useActionState(resolveTeamRequest, {});
  return (
    <li>
      <strong>{row.personName}</strong>
      <p>{row.teamName}</p>
      {row.note ? <p className="muted">Nota: {row.note}</p> : null}
      <form
        action={action}
        aria-label={`Resolver solicitud de ${row.personName} para ${row.teamName}`}
        aria-busy={pending}
      >
        <input type="hidden" name="request" value={row.id} />
        <SubmitButton
          name="decision"
          value="approve"
          disabled={!!state.success}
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
    </li>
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
