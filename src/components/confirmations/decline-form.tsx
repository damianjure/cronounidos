"use client";
import { useId, useState, type ReactNode } from "react";
import { SubmitButton } from "@/components/submit-button";
import { respondAssignments } from "@/app/(interno)/confirmaciones/actions";
import { declineReasonMessage } from "@/lib/confirmations/decline-reason";

export function DeclineForm({ hidden }: { hidden: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>No puedo</summary>
      <form
        action={respondAssignments}
        noValidate
        className="decline-form"
        onSubmit={(event) => {
          const value = new FormData(event.currentTarget).get("reason");
          const message = declineReasonMessage(
            typeof value === "string" ? value : "",
          );
          setError(message);
          if (message) event.preventDefault();
        }}
      >
        {hidden}
        <div className="field-group">
          <label className="field" htmlFor={id}>
            ¿Por qué no podés? (mínimo 3 caracteres)
          </label>
          <textarea
            id={id}
            name="reason"
            required
            minLength={3}
            maxLength={300}
            rows={3}
            placeholder="Escribí el motivo…"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            onChange={() => {
              if (error) setError(null);
            }}
          />
          {error && (
            <p className="field-error" role="alert" id={`${id}-error`}>
              {error}
            </p>
          )}
        </div>
        <SubmitButton name="status" value="unavailable">
          Avisar que no puedo
        </SubmitButton>
        <button
          type="button"
          className="button button-ghost"
          onClick={() => {
            setError(null);
            setOpen(false);
          }}
        >
          Cancelar
        </button>
      </form>
    </details>
  );
}
