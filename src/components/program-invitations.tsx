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
  title = "Invitar con acceso",
  intro = "Invitás a Pastor, a Responsables o a Integrantes, también de Coordinación.",
  open,
  selectedPerson,
  defaultEmail,
}: {
  people: { id: string; name: string }[];
  options: AccessOption[];
  title?: string;
  intro?: string;
  open?: boolean;
  selectedPerson?: string;
  defaultEmail?: string;
}) {
  const id = useId();
  const [state, action, pending] = useActionState(inviteProgramAccess, {
    message: "",
  });
  const { ref, attrs, error } = useFormFeedback(state);
  return (
    <details className="panel" open={open}>
      <summary>{title}</summary>
      <p className="muted">
        {intro} {DELIVERY_NOTE}
      </p>
      <form ref={ref} action={action} className="editor-fields">
        <label className="field">
          Persona
          <select name="person" required defaultValue={selectedPerson ?? ""}>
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
          <select
            name="access"
            required
            defaultValue={options.length === 1 ? options[0].value : ""}
          >
            {options.length !== 1 && (
              <option value="" disabled>
                Elegí el acceso
              </option>
            )}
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
            autoComplete="off"
            enterKeyHint="send"
            spellCheck={false}
            required
            maxLength={254}
            defaultValue={defaultEmail}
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
