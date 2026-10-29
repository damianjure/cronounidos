"use client";
import { revokeOfflineIdentity } from "@/lib/offline/identity";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import Link from "next/link";
import { useFormFeedback } from "./form-feedback";
import { useState, useActionState } from "react";
import { authAction, googleSignIn } from "@/app/auth/actions";
import { Button } from "./ui/button";
function revokeCopy() {
  try {
    revokeOfflineIdentity();
  } catch {
    /* Server clears the cookie too. */
  }
}
export function AuthForm({
  mode = "login",
  googleEnabled = false,
}: {
  mode?: "login" | "signup" | "recover" | "update";
  googleEnabled?: boolean;
}) {
  const [state, action, pending] = useActionState(authAction.bind(null, mode), {
    message: "",
  });
  const { ref: formRef, attrs, error: fieldError } = useFormFeedback(state);
  const [values, setValues] = useState({
    displayName: "",
    email: "",
    password: "",
  });
  const input = (name: keyof typeof values) => ({
    ...attrs(name),
    disabled: pending,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setValues((v) => ({ ...v, [name]: e.target.value })),
  });
  const title = {
    login: "Ingresar a mi cuenta",
    signup: "Crear una cuenta",
    recover: "Recuperar contraseña",
    update: "Elegir nueva contraseña",
  }[mode];
  return (
    <section className="panel auth-form">
      <h1>{title}</h1>
      <p className="muted" style={{ marginTop: 12 }}>
        {mode === "signup"
          ? "El registro no habilita acceso interno: tu cuenta necesita aprobación."
          : "Usá el correo de tu cuenta de Crono US."}
      </p>
      <form onSubmit={revokeCopy} action={action} ref={formRef}>
        <RequiredLegend />
        {mode === "signup" && (
          <label className="field">
            <RequiredLabel>Nombre visible</RequiredLabel>
            <input
              aria-label="Nombre visible"
              name="displayName"
              {...input("displayName")}
              autoComplete="name"
              required
              minLength={2}
              maxLength={100}
            />
            {fieldError("displayName")}
          </label>
        )}
        <label className="field">
          <RequiredLabel>Correo electrónico</RequiredLabel>
          <input
            type="email"
            aria-label="Correo electrónico"
            name="email"
            {...input("email")}
            autoComplete="email"
            required
            maxLength={254}
          />
          {fieldError("email")}
        </label>
        {mode !== "recover" && (
          <label className="field">
            <RequiredLabel>Contraseña</RequiredLabel>
            <input
              type="password"
              name="password"
              {...input("password")}
              aria-label="Contraseña"
              aria-describedby={
                [
                  attrs("password")["aria-describedby"],
                  mode === "login" ? undefined : "password-requirements",
                ]
                  .filter(Boolean)
                  .join(" ") || undefined
              }
              minLength={10}
              maxLength={128}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
            />
            {fieldError("password")}
            {mode !== "login" && (
              <span id="password-requirements" className="muted">
                Al menos 10 caracteres.
              </span>
            )}
          </label>
        )}
        {state.message && (
          <p
            className={`form-message ${state.ok ? "" : "error"}`}
            tabIndex={-1}
            role={state.ok ? "status" : "alert"}
          >
            {state.message}
          </p>
        )}
        <Button disabled={pending}>
          {pending
            ? "Procesando…"
            : mode === "recover"
              ? "Enviar enlace"
              : mode === "update"
                ? "Actualizar contraseña"
                : title}
        </Button>
      </form>
      {googleEnabled && (mode === "login" || mode === "signup") && (
        <GoogleSignInButton />
      )}
      <div className="auth-links">
        {mode !== "login" && <Link href="/ingresar">Ya tengo cuenta</Link>}
        {mode === "login" && (
          <>
            <Link href="/registro">Crear cuenta</Link>
            <Link href="/recuperar">Olvidé mi contraseña</Link>
          </>
        )}
        <Link href="/">Ver agenda pública</Link>
      </div>
    </section>
  );
}

function GoogleSignInButton() {
  const [state, action, pending] = useActionState(googleSignIn, {
    message: "",
  });
  return (
    <form onSubmit={revokeCopy} action={action} style={{ marginTop: 20 }}>
      <p className="muted">O continuá con Google</p>
      <Button variant="outline" disabled={pending}>
        {pending ? "Abriendo Google…" : "Continuar con Google"}
      </Button>
      {state.message && (
        <p role="alert" className="notice error">
          {state.message}
        </p>
      )}
      <p className="muted">
        Una cuenta nueva igualmente necesita aprobación. No pedimos acceso a
        Drive.
      </p>
    </form>
  );
}
