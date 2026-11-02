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
  // The login screen greets the team; its button keeps the plain action.
  const heading = mode === "login" ? "Entrá a tu equipo" : undefined;
  const title = {
    login: "Ingresar",
    signup: "Crear una cuenta",
    recover: "Recuperar contraseña",
    update: "Elegir nueva contraseña",
  }[mode];
  return (
    <section className="panel auth-form">
      <h1>{heading ?? title}</h1>
      {mode === "signup" && (
        <p className="muted" style={{ marginTop: 12 }}>
          Después de crearla, un líder aprueba tu cuenta.
        </p>
      )}
      {mode === "login" && googleEnabled && <GoogleSignInButton lead />}
      <form onSubmit={revokeCopy} action={action} ref={formRef}>
        {mode !== "login" && <RequiredLegend />}
        {mode === "signup" && (
          <label className="field">
            <FieldLabel marked>Nombre visible</FieldLabel>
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
          <FieldLabel marked={mode !== "login"}>
            {mode === "login" ? "Correo" : "Correo electrónico"}
          </FieldLabel>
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
            <FieldLabel marked={mode !== "login"}>Contraseña</FieldLabel>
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
      {googleEnabled && mode === "signup" && <GoogleSignInButton />}
      {mode === "login" && (
        <p className="muted">
          ¿Primera vez? Un líder aprueba tu cuenta antes de que puedas entrar.
        </p>
      )}
      <div className="auth-links">
        {mode !== "login" && <Link href="/ingresar">Ya tengo cuenta</Link>}
        {mode === "login" && (
          <>
            <Link href="/recuperar">Olvidé mi contraseña</Link>
            <Link href="/registro">Crear cuenta</Link>
          </>
        )}
        <Link href="/">Ver agenda pública</Link>
      </div>
    </section>
  );
}

// Same label box as RequiredLabel, minus the asterisk where the form has none.
function FieldLabel({
  marked,
  children,
}: {
  marked: boolean;
  children: string;
}) {
  return marked ? (
    <RequiredLabel>{children}</RequiredLabel>
  ) : (
    <span className="field-label">{children}</span>
  );
}

function GoogleSignInButton({ lead = false }: { lead?: boolean }) {
  const [state, action, pending] = useActionState(googleSignIn, {
    message: "",
  });
  return (
    <form
      onSubmit={revokeCopy}
      action={action}
      className={lead ? "auth-google lead" : "auth-google"}
    >
      {!lead && <p className="muted">o con Google</p>}
      <Button variant="outline" disabled={pending}>
        {pending ? "Abriendo Google…" : "Continuar con Google"}
      </Button>
      {state.message && (
        <p role="alert" className="notice error">
          {state.message}
        </p>
      )}
      {lead ? (
        <p className="auth-divider muted">o con tu correo</p>
      ) : (
        <p className="muted">
          Si es tu primera vez, un líder aprueba tu cuenta.
        </p>
      )}
    </form>
  );
}
