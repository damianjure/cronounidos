"use client";
import { keepOnFailure } from "@/lib/keep-on-failure";
import { useActionState } from "react";
import { requestTeamForPerson } from "@/app/(interno)/cross-team-actions";
import { SubmitButton } from "@/components/submit-button";
import { NOTE_MAX } from "@/lib/team-request";
import { UnsavedFields } from "@/components/ui/unsaved-fields";

/** A Responsable asks for one of their people to join another team. */
export function CrossTeamRequest({
  people,
  teams,
}: {
  people: { id: string; name: string }[];
  teams: { id: string; name: string }[];
}) {
  const [state, action] = useActionState(
    keepOnFailure<Awaited<ReturnType<typeof requestTeamForPerson>>>(
      requestTeamForPerson,
      (error) => ({ error }),
    ),
    {},
  );
  if (!people.length || !teams.length) return null;
  return (
    <>
      <p className="muted">Decide el otro Responsable y la persona acepta.</p>
      <form
        action={action}
        className="auth-form"
        onReset={(event) => {
          // React resets a form after its action: a refusal keeps what was typed.
          if (state.error) event.preventDefault();
        }}
      >
        <UnsavedFields description="Lo que escribiste se pierde si salís ahora." />
        <label className="field">
          Persona
          <select name="person" required defaultValue="">
            <option value="" disabled>
              Elegí una persona
            </option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Equipo
          <select name="team" required defaultValue="">
            <option value="" disabled>
              Elegí un equipo
            </option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Nota (opcional)
          <textarea name="note" maxLength={NOTE_MAX} rows={2} />
        </label>
        <SubmitButton pendingText="Enviando…">Enviar pedido</SubmitButton>
      </form>
      {state.error ? (
        <div role="alert" className="notice error">
          <p>{state.error}</p>
          {state.reasons ? (
            <ul>
              {state.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {state.success ? (
        <p role="status" className="notice">
          {state.success}
        </p>
      ) : null}
    </>
  );
}
