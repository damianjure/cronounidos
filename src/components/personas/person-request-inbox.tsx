"use client";
import { useActionState, useState } from "react";
import { resolveTeamPersonRequest } from "@/app/(interno)/team-person-request-actions";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import type {
  TeamPersonRequestData,
  TeamPersonRequestRow,
} from "@/lib/team-person-requests";

function Row({ row }: { row: TeamPersonRequestRow }) {
  const [state, action, pending] = useActionState(resolveTeamPersonRequest, {});
  const [rejecting, setRejecting] = useState(false);
  const duplicate = state.error?.includes("Ya hay una persona") ?? false;
  return (
    <li>
      <strong>{row.personName}</strong>
      <p>
        {row.teamName} · lo pide {row.requestedByName}
      </p>
      {row.note ? <p className="muted">Nota: {row.note}</p> : null}
      <form
        action={action}
        aria-label={`Responder el pedido de ${row.personName} para ${row.teamName}`}
        aria-busy={pending}
      >
        <input type="hidden" name="request" value={row.id} />
        {rejecting ? (
          <>
            <label>
              ¿Por qué no? (opcional)
              <input name="note" maxLength={200} autoComplete="off" autoFocus />
            </label>
            <div className="toolbar">
              <SubmitButton
                name="decision"
                value="reject"
                disabled={!!state.success}
                pendingText="Rechazando…"
              >
                Confirmar rechazo
              </SubmitButton>
              <Button
                type="button"
                variant="outline"
                disabled={pending || !!state.success}
                onClick={() => setRejecting(false)}
              >
                Volver
              </Button>
            </div>
          </>
        ) : (
          <div className="toolbar">
            <SubmitButton
              name="decision"
              value="accept"
              disabled={!!state.success}
              pendingText="Aceptando…"
            >
              Aceptar
            </SubmitButton>
            {duplicate && (
              <SubmitButton
                name="decision"
                value="accept-duplicate"
                variant="outline"
                disabled={!!state.success}
                pendingText="Aceptando…"
              >
                Es otra persona
              </SubmitButton>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={pending || !!state.success}
              onClick={() => setRejecting(true)}
            >
              Rechazar
            </Button>
          </div>
        )}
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

/** What the Responsable of a team (or Administración) has to answer. */
export function PersonRequestInbox({ rows, error }: TeamPersonRequestData) {
  const pending = rows.filter((row) => row.status === "pending" && !row.mine);
  if (!error && pending.length === 0) return null;
  return (
    <section className="panel" aria-labelledby="person-requests-title">
      <h2 id="person-requests-title">Pedidos de alta</h2>
      {error ? (
        <p role="alert" className="notice error">
          {error}
        </p>
      ) : (
        <ul className="member-list">
          {pending.map((row) => (
            <Row key={row.id} row={row} />
          ))}
        </ul>
      )}
    </section>
  );
}
