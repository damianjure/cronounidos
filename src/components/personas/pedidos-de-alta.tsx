"use client";
import { useActionState, useId } from "react";
import {
  cancelTeamPersonRequest,
  requestTeamPerson,
} from "@/app/(interno)/team-person-request-actions";
import { SubmitButton } from "@/components/submit-button";
import {
  requestStateText,
  type TeamPersonRequestData,
} from "@/lib/team-person-requests";

type TeamOption = { id: string; name: string };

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

// «Pedidos de alta»: Coordinación asks the Responsable of a team that already has
// one to add a NEW person. Nothing is created until he accepts.
export function PedidosDeAlta({
  rows,
  error,
  teams,
}: TeamPersonRequestData & { teams: TeamOption[] }) {
  const [state, action, pending] = useActionState(requestTeamPerson, {});
  const requestId = useId();
  const mine = rows.filter((row) => row.mine);
  return (
    <section className="panel" aria-labelledby="pedidos-alta-title">
      <h2 id="pedidos-alta-title">Pedidos de alta</h2>
      <p className="muted">
        Para un equipo con Responsable, él habilita a la persona.
      </p>
      <details className="personas-advanced">
        <summary>Pedir el alta de una persona</summary>
        <form
          action={action}
          aria-busy={pending}
          key={state.success ? "sent" : "form"}
        >
          <input
            type="hidden"
            name="request"
            value={crypto.randomUUID?.() ?? requestId}
          />
          <label>
            Equipo
            <select name="team" required defaultValue="">
              <option value="" disabled>
                Elegí un equipo
              </option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Nombre
            <input name="first" required maxLength={100} autoComplete="off" />
          </label>
          <label>
            Apellido
            <input name="last" required maxLength={100} autoComplete="off" />
          </label>
          <label>
            Nota (opcional)
            <input name="note" maxLength={500} autoComplete="off" />
          </label>
          <SubmitButton pendingText="Enviando…">Pedir alta</SubmitButton>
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
        </form>
      </details>
      {error ? (
        <p role="alert" className="notice error">
          {error}
        </p>
      ) : mine.length === 0 ? (
        <p className="muted">No tenés pedidos.</p>
      ) : (
        <ul className="member-list">
          {mine.map((row) => (
            <li key={row.id}>
              <strong>{row.personName}</strong>
              <p>{row.teamName}</p>
              <p className="muted">{requestStateText(row)}</p>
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
