"use client";
import { useActionState, useId } from "react";
import { Button } from "@/components/ui/button";
import { RequiredLabel } from "@/components/ui/required";
import { useFormFeedback } from "@/components/form-feedback";
import { inviteProgramAccess } from "@/app/(interno)/personas/invitaciones-actions";
import { DELIVERY_NOTE } from "@/lib/invitations";
import type { AccessOption } from "@/lib/program-invites";

/** Personas: the Responsable de Programa invites Pastor, Responsables and Integrantes. */
export function ProgramInvitations({
  people,
  options,
}: {
  people: { id: string; name: string }[];
  options: AccessOption[];
}) {
  const id = useId();
  const [state, action, pending] = useActionState(inviteProgramAccess, {
    message: "",
  });
  const { ref, attrs, error } = useFormFeedback(state);
  return (
    <details className="panel">
      <summary>Invitar con acceso</summary>
      <p className="muted">
        Invitás a Pastor, a Responsables o a Integrantes, incluido Programa.{" "}
        {DELIVERY_NOTE}
      </p>
      <form ref={ref} action={action} className="editor-fields">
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
          Acceso
          <select name="access" required defaultValue="">
            <option value="" disabled>
              Elegí el acceso
            </option>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <div className="field">
          <label htmlFor={`${id}-email`}>
            <RequiredLabel>Correo</RequiredLabel>
          </label>
          <input
            id={`${id}-email`}
            name="email"
            type="email"
            required
            maxLength={254}
            {...attrs("email")}
          />
          {error("email")}
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? "Procesando…" : "Invitar"}
        </Button>
        {state.message && (
          <p
            tabIndex={-1}
            className={state.ok ? "form-message" : "form-message error"}
            role={state.ok ? "status" : "alert"}
          >
            {state.message}
          </p>
        )}
      </form>
    </details>
  );
}
