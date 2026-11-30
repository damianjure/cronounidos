"use client";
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
  const [state, action] = useActionState(requestTeamForPerson, {});
  if (!people.length || !teams.length) return null;
  return (
    <section className="panel" aria-labelledby="cross-team-title">
      <h2 id="cross-team-title">Pedir que se sume a otro equipo</h2>
      <p className="muted">
        No le das el acceso: lo resuelve el Responsable del otro equipo y la
        persona tiene que aceptar.
      </p>
      <form action={action} className="auth-form">
        <UnsavedFields
          title="¿Salir sin enviar el pedido?"
          description="Lo que escribiste se pierde si salís ahora."
          confirmLabel="Salir sin enviar"
        />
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
        <p role="alert" className="notice error">
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p role="status" className="notice">
          {state.success}
        </p>
      ) : null}
    </section>
  );
}
