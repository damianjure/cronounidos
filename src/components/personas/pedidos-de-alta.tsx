"use client";
import { useActionState } from "react";
import { cancelTeamPersonRequest } from "@/app/(interno)/team-person-request-actions";
import { SubmitButton } from "@/components/submit-button";
import {
  requestStateText,
  type TeamPersonRequestData,
} from "@/lib/team-person-requests";

function Cancel({ id, label }: { id: string; label: string }) {
  const [state, action, pending] = useActionState(cancelTeamPersonRequest, {});
  return (
    <form
      action={action}
      aria-label={`Retirar el pedido de ${label}`}
      aria-busy={pending}
    >
      <input type="hidden" name="request" value={id} />
      <SubmitButton
        variant="outline"
        pendingText="Retirando…"
        disabled={!!state.success}
      >
        Retirar
      </SubmitButton>
      {state.error && (
        <p role="alert" className="notice error">
          {state.error}
        </p>
      )}
    </form>
  );
}

// What the viewer asked for and how it went. Asking is done in «Agregar
// persona»; with nothing asked, this takes no room.
export function PedidosDeAlta({
  rows,
  error,
  responsibles,
}: TeamPersonRequestData & { responsibles: Record<string, string> }) {
  const mine = rows.filter((row) => row.mine);
  if (!error && mine.length === 0) return null;
  const pending = mine.filter((row) => row.status === "pending").length;
  return (
    <section className="panel" aria-labelledby="pedidos-alta-title">
      <h2 id="pedidos-alta-title">
        Pedidos de alta
        {pending > 0 &&
          ` · ${pending} ${pending === 1 ? "pendiente" : "pendientes"}`}
      </h2>
      {error ? (
        <p role="alert" className="notice error">
          {error}
        </p>
      ) : (
        <ul className="member-list">
          {mine.map((row) => (
            <li key={row.id}>
              <strong>{row.personName}</strong>
              <p>{row.teamName}</p>
              <p className="muted">
                {requestStateText(row, responsibles[row.teamId])}
              </p>
              {row.status === "pending" && (
                <Cancel id={row.id} label={row.personName} />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
