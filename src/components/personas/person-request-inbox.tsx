"use client";
import { keepOnFailure } from "@/lib/keep-on-failure";
import { useActionState, useState } from "react";
import { resolveTeamPersonRequest } from "@/app/(interno)/team-person-request-actions";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import {
  personRequestNeedsAttention,
  type TeamPersonRequestData,
  type TeamPersonRequestRow,
} from "@/lib/team-person-requests";

function Row({
  row,
  onAnswered,
}: {
  row: TeamPersonRequestRow;
  onAnswered: (text: string) => void;
}) {
  const [state, action, pending] = useActionState(
    async (
      previous: Awaited<ReturnType<typeof resolveTeamPersonRequest>>,
      form: FormData,
    ) => {
      // A dropped connection keeps the row: answering again finishes the job.
      const result = await keepOnFailure<typeof previous>(
        resolveTeamPersonRequest,
        () => ({ error: "No se pudo responder. Reintentá." }),
      )(previous, form);
      if (result.success) onAnswered(`${row.personName}: ${result.success}`);
      return result;
    },
    {},
  );
  const [rejecting, setRejecting] = useState(false);
  const retry = row.status === "accepted" && row.invitationRetry;
  const duplicate = state.error?.includes("Ya hay una persona") ?? false;
  return (
    <li>
      <strong>{row.personName}</strong>
      <p>
        {row.teamName} · lo pide {row.requestedByName}
      </p>
      {row.existing && <p className="muted">Ya está en el directorio.</p>}
      {retry ? (
        <p className="muted">
          Ya está en el equipo. Falta invitar a {row.email}.
        </p>
      ) : row.email ? (
        <p className="muted">Al aceptar, se invita a {row.email}.</p>
      ) : null}
      {row.note ? <p className="muted">Nota: {row.note}</p> : null}
      <form
        action={action}
        aria-label={`Responder el pedido de ${row.personName} para ${row.teamName}`}
        aria-busy={pending}
        onReset={(event) => {
          // React resets a form after its action: a refusal keeps what was typed.
          if (state.error) event.preventDefault();
        }}
      >
        <input type="hidden" name="request" value={row.id} />
        {rejecting && !retry ? (
          <>
            <label>
              ¿Por qué no? (opcional)
              <input name="note" maxLength={200} autoComplete="off" autoFocus />
            </label>
            <div className="editor-toolbar">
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
          <div className="editor-toolbar">
            <SubmitButton
              name="decision"
              value="accept"
              disabled={!!state.success && !retry}
              pendingText={retry ? "Reintentando…" : "Aceptando…"}
            >
              {retry ? "Reintentar invitación" : "Aceptar"}
            </SubmitButton>
            {duplicate && !retry && (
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
            {!retry && (
              <Button
                type="button"
                variant="outline"
                disabled={pending || !!state.success}
                onClick={() => setRejecting(true)}
              >
                Rechazar
              </Button>
            )}
          </div>
        )}
      </form>
      {state.error && (
        <p role="alert" className="notice error">
          {state.error}
        </p>
      )}
    </li>
  );
}

/** What the Responsable of a team (or Administración) has to answer. */
export function PersonRequestInbox({ rows, error }: TeamPersonRequestData) {
  // An answered row leaves the list with the page: what happened stays here.
  const [answered, setAnswered] = useState("");
  const pending = rows.filter(personRequestNeedsAttention);
  if (!error && !answered && pending.length === 0) return null;
  return (
    <section className="panel" aria-labelledby="person-requests-title">
      <h2 id="person-requests-title">Pedidos de alta</h2>
      {answered && (
        <p role="status" className="notice">
          {answered}
        </p>
      )}
      {error ? (
        <p role="alert" className="notice error">
          {error}
        </p>
      ) : (
        <ul className="member-list">
          {pending.map((row) => (
            <Row key={row.id} row={row} onAnswered={setAnswered} />
          ))}
        </ul>
      )}
    </section>
  );
}
