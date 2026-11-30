"use client";
import { useReducer } from "react";
import { passwordVisibility } from "@/lib/password-visibility";
import { changePassword } from "@/app/cambiar-clave/actions";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { Button } from "@/components/ui/button";
import { useHandSubmit } from "@/components/action-form";
import { useFormFeedback } from "@/components/form-feedback";
import { UnsavedFields } from "@/components/ui/unsaved-fields";

export function ChangePasswordForm({
  withPassword,
}: {
  // false: a Google-only account adding its first password (no current one).
  withPassword: boolean;
}) {
  // Sent by hand: a native action would empty the new-password fields after a
  // wrong current one (F1-07). A successful change does clear the form.
  const { state, pending, onSubmit } = useHandSubmit(changePassword, {
    resetOnOk: true,
  });
  const { ref, attrs, error } = useFormFeedback(state);
  const [show, dispatchShow] = useReducer(passwordVisibility, false);
  const type = show ? "text" : "password";
  return (
    <form method="post" onSubmit={onSubmit} ref={ref}>
      <UnsavedFields
        title="¿Salir sin cambiar la clave?"
        description="La clave nueva no se guardó."
        confirmLabel="Salir sin guardar"
      />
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
          onChange={(e) =>
            dispatchShow({ type: "toggle", checked: e.target.checked })
          }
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
      <Button disabled={pending} aria-busy={pending || undefined}>
        {pending
          ? "Guardando…"
          : withPassword
            ? "Cambiar contraseña"
            : "Agregar contraseña"}
      </Button>
    </form>
  );
}
