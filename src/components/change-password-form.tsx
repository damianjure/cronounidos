"use client";
import { useActionState, useState } from "react";
import { changePassword } from "@/app/cambiar-clave/actions";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { SubmitButton } from "@/components/submit-button";
import { useFormFeedback } from "@/components/form-feedback";

export function ChangePasswordForm({
  withPassword,
}: {
  // false: a Google-only account adding its first password (no current one).
  withPassword: boolean;
}) {
  const [state, action] = useActionState(changePassword, { message: "" });
  const { ref, attrs, error } = useFormFeedback(state);
  const [show, setShow] = useState(false);
  const type = show ? "text" : "password";
  return (
    <form action={action} ref={ref}>
      <RequiredLegend />
      {withPassword && (
        <label className="field">
          <RequiredLabel>Contraseña actual</RequiredLabel>
          <input
            name="current"
            type={type}
            autoComplete="current-password"
            maxLength={128}
            required
            {...attrs("current")}
          />
          {error("current")}
        </label>
      )}
      <label className="field">
        <RequiredLabel>Contraseña nueva</RequiredLabel>
        <input
          name="password"
          type={type}
          autoComplete="new-password"
          maxLength={128}
          required
          aria-describedby={
            [attrs("password")["aria-describedby"], "change-password-help"]
              .filter(Boolean)
              .join(" ") || undefined
          }
          aria-invalid={attrs("password")["aria-invalid"]}
        />
        <span id="change-password-help" className="muted">
          Al menos 10 caracteres. Una frase larga es mejor que una clave con
          símbolos. Evitá tu nombre, tu correo y las claves comunes.
        </span>
        {error("password")}
      </label>
      <label className="field">
        <RequiredLabel>Repetí la contraseña nueva</RequiredLabel>
        <input
          name="passwordConfirm"
          type={type}
          autoComplete="new-password"
          maxLength={128}
          required
          {...attrs("passwordConfirm")}
        />
        {error("passwordConfirm")}
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={show}
          onChange={(e) => setShow(e.target.checked)}
        />
        Mostrar contraseñas
      </label>
      {state.message && (
        <p
          className={`form-message ${state.ok ? "" : "error"}`}
          tabIndex={-1}
          role={state.ok ? "status" : "alert"}
        >
          {state.message}
        </p>
      )}
      <SubmitButton>
        {withPassword ? "Cambiar contraseña" : "Agregar contraseña"}
      </SubmitButton>
    </form>
  );
}
