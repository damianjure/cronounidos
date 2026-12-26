"use client";
import { useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { PillPicker } from "@/components/pick/pill-picker";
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
}: {
  people: { id: string; name: string }[];
  options: AccessOption[];
  title?: string;
  intro?: string;
  open?: boolean;
  selectedPerson?: string;
}) {
  const id = useId();
  const [chosen, setChosen] = useState<string[]>(
    selectedPerson ? [selectedPerson] : [],
  );
  const [state, action, pending] = useActionState(inviteProgramAccess, {
    message: "",
  });
  const { ref, attrs, error } = useFormFeedback(state);
  const only = options.length === 1 ? options[0] : null;
  return (
    <details className="panel" open={open}>
      <summary>{title}</summary>
      <p className="muted">
        {intro} {DELIVERY_NOTE}
      </p>
      <form
        ref={ref}
        action={action}
        className="editor-fields"
        onReset={(event) => {
          // React resets a form after its action: a refusal keeps what was typed.
          if (state.message && !state.ok) event.preventDefault();
        }}
      >
        <PillPicker
          mode="single"
          options={people}
          value={chosen}
          onChange={setChosen}
          name="person"
          legend="Persona"
          legendClassName=""
          searchLabel="Buscar persona"
          placeholder="Escribí un nombre"
          noMatch="Nadie coincide."
          required
        />
        {only ? (
          <input type="hidden" name="access" value={only.value} />
        ) : (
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
        )}
        {only && <p className="muted">Acceso: {only.label}</p>}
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
