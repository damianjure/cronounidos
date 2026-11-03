"use client";
import { useActionState } from "react";
import { completeProfile } from "@/app/completar-perfil/actions";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { SubmitButton } from "@/components/submit-button";
import { useFormFeedback } from "@/components/form-feedback";
import type { ProfileFieldKey, ProfilePrefill } from "@/lib/profile";

const FIELD: Record<
  ProfileFieldKey,
  {
    label: string;
    required: boolean;
    autoComplete: string;
    type?: string;
    inputMode?: "tel";
    hint?: string;
  }
> = {
  firstName: { label: "Nombre", required: true, autoComplete: "given-name" },
  lastName: { label: "Apellido", required: true, autoComplete: "family-name" },
  phone: {
    label: "Teléfono",
    required: false,
    autoComplete: "tel",
    type: "tel",
    inputMode: "tel",
    hint: "Opcional. Solo lo ven los líderes que aprueban tu cuenta.",
  },
};

export function ProfileForm({
  email,
  prefill,
  provider,
}: {
  email: string | null;
  prefill: ProfilePrefill;
  provider: "google" | "email";
}) {
  const [state, action] = useActionState(completeProfile, { message: "" });
  const { ref, attrs, error } = useFormFeedback(state);
  return (
    <form action={action} ref={ref}>
      <RequiredLegend />
      {email && (
        <p className="muted">
          Cuenta: <strong>{email}</strong>
          {provider === "google" && " (de tu cuenta de Google)"}
        </p>
      )}
      {prefill.order.map((key) => {
        const f = FIELD[key];
        const hintId = `profile-${key}-hint`;
        const fromProvider = prefill.fromProvider.includes(key);
        const note = fromProvider ? "Tomado de tu cuenta de Google." : f.hint;
        return (
          <label className="field" key={key}>
            {f.required ? (
              <RequiredLabel>{f.label}</RequiredLabel>
            ) : (
              <span className="field-label">{f.label}</span>
            )}
            <input
              name={key}
              type={f.type ?? "text"}
              inputMode={f.inputMode}
              autoComplete={f.autoComplete}
              defaultValue={prefill.values[key]}
              required={f.required}
              maxLength={key === "phone" ? 30 : 60}
              {...attrs(key)}
              aria-describedby={
                [attrs(key)["aria-describedby"], note ? hintId : undefined]
                  .filter(Boolean)
                  .join(" ") || undefined
              }
            />
            {note && (
              <span id={hintId} className="muted">
                {note}
              </span>
            )}
            {error(key)}
          </label>
        );
      })}
      {state.message && (
        <p
          className={`form-message ${state.ok ? "" : "error"}`}
          tabIndex={-1}
          role={state.ok ? "status" : "alert"}
        >
          {state.message}
        </p>
      )}
      <SubmitButton>Guardar y continuar</SubmitButton>
    </form>
  );
}
