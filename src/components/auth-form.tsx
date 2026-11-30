"use client";
import { SIGNUP_NOTE } from "@/lib/access-note";
import { revokeOfflineIdentity } from "@/lib/offline/identity";
import { Check, ChevronLeft, Circle } from "lucide-react";
import { validateNewPassword } from "@/lib/password-policy";
import Link from "next/link";
import { useFormFeedback } from "./form-feedback";
import { useState, useActionState, useReducer, useEffect, useRef } from "react";
import { passwordVisibility } from "@/lib/password-visibility";
import { valuesAfterAnswer, type AuthValues } from "@/lib/auth-form-values";
import { useHandSubmit } from "./action-form";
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
  returnTo,
  accountEmail,
  initialStep = "email",
}: {
  mode?: "login" | "signup" | "recover" | "update";
  googleEnabled?: boolean;
  /** F1-19: the path to come back to after signing in (validated on the server). */
  returnTo?: string;
  /** «Elegir nueva contraseña»: the account the link belongs to (display only). */
  accountEmail?: string | null;
  /** Login only: which of the two steps opens first (tests render the second). */
  initialStep?: "email" | "password";
}) {
  const [values, setValues] = useState<AuthValues>({
    email: "",
    password: "",
    passwordConfirm: "",
  });
  // Fase 7 · Ingresar: the email comes first and the password second. It is a
  // step of the same form: the email input stays in it (locked) and the one
  // submit sends the same fields to the same action. Nothing is asked of the
  // server between the two steps, so it cannot tell whether an email exists.
  const [step, setStep] = useState<"email" | "password">(initialStep);
  const [emailProblem, setEmailProblem] = useState("");
  const passwordInput = useRef<HTMLInputElement>(null);
  // Sent by hand: a native action resets the form, which unticked «Mostrar
  // contraseña» while the keys stayed visible (F1-05). A success clears the
  // password fields (F1-06); a mistake keeps what was typed.
  const { state, pending, onSubmit } = useHandSubmit(async (previous, data) => {
    const answer = await authAction(mode, previous, data);
    setValues((v) => valuesAfterAnswer(v, answer));
    return answer;
  });
  const { ref: formRef, attrs, error: fieldError } = useFormFeedback(state);
  const [showPassword, dispatchShow] = useReducer(passwordVisibility, false);
  const twoStep = mode === "login";
  // A server complaint about the email sends the person back to that step.
  const onPasswordStep =
    twoStep && step === "password" && !state.fieldErrors?.email;
  useEffect(() => {
    if (onPasswordStep) passwordInput.current?.focus();
  }, [onPasswordStep]);
  const choosing = mode === "signup" || mode === "update";
  const input = (name: keyof typeof values) => ({
    ...attrs(name),
    disabled: pending,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setValues((v) => ({ ...v, [name]: e.target.value })),
  });
  const title = {
    login: "Ingresar",
    signup: "Crear cuenta",
    recover: "Recuperar contraseña",
    update: "Nueva contraseña",
  }[mode];
  const heading = mode === "login" ? "Entrá a tu equipo" : title;
  const buttonText = pending
    ? "Procesando…"
    : {
        login: onPasswordStep ? "Ingresar" : "Continuar con mi correo",
        signup: "Crear mi cuenta",
        recover: "Enviar enlace",
        update: "Guardar contraseña",
      }[mode];
  const rules = mode === "update" ? passwordRules(values.password) : null;
  const toggle = (
    <button
      type="button"
      className="auth-show"
      onClick={() => dispatchShow({ type: "toggle", checked: !showPassword })}
      aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
    >
      {showPassword ? "Ocultar" : "Mostrar"}
    </button>
  );
  const failed = !state.ok && !!state.message;
  const message = state.message && (
    <p
      className={`form-message ${state.ok ? "" : "error"}`}
      tabIndex={-1}
      role={state.ok ? "status" : "alert"}
    >
      {state.message}
      {mode === "login" && failed && !state.fieldErrors && (
        <>
          {" "}
          <Link href="/recuperar">¿Olvidaste tu contraseña?</Link>
        </>
      )}
    </p>
  );
  return (
    <section className="panel auth-form">
      {mode !== "login" && (
        <Link href="/ingresar" className="auth-back">
          <ChevronLeft size={18} aria-hidden="true" /> Ingresar
        </Link>
      )}
      <h1>{heading}</h1>
      {mode === "signup" && (
        <p className="muted" style={{ marginTop: 12 }}>
          {SIGNUP_NOTE}
        </p>
      )}
      {mode === "recover" && (
        <p className="muted" style={{ marginTop: 12 }}>
          Te mandamos un enlace para elegir una nueva.
        </p>
      )}
      {mode === "update" && accountEmail && (
        <p className="muted" style={{ marginTop: 12 }}>
          Para <strong>{accountEmail}</strong>
        </p>
      )}
      {mode === "login" && googleEnabled && (
        <GoogleSignInButton lead returnTo={returnTo} />
      )}
      <form
        method="post"
        noValidate
        onSubmit={(event) => {
          if (twoStep && !onPasswordStep) {
            // First step: nothing is sent, the password field just opens.
            event.preventDefault();
            const field = event.currentTarget.elements.namedItem("email");
            if (field instanceof HTMLInputElement && !field.checkValidity()) {
              setEmailProblem("Ingresá un correo válido.");
              return;
            }
            setEmailProblem("");
            setStep("password");
            return;
          }
          revokeCopy();
          onSubmit(event);
        }}
        ref={formRef}
      >
        {mode === "login" && returnTo ? (
          <input type="hidden" name="volver" value={returnTo} />
        ) : null}
        {mode !== "update" && (
          <label className="field">
            <span className="field-label">Correo</span>
            <input
              type="email"
              aria-label="Correo electrónico"
              autoCapitalize="none"
              name="email"
              {...input("email")}
              readOnly={onPasswordStep}
              autoComplete={twoStep ? "username" : "email"}
              required
              maxLength={254}
            />
            {onPasswordStep && (
              <button
                type="button"
                className="auth-show"
                onClick={() => setStep("email")}
              >
                Cambiar correo
              </button>
            )}
            {fieldError("email") ??
              (emailProblem && !onPasswordStep ? (
                <span className="field-error" role="alert">
                  {emailProblem}
                </span>
              ) : null)}
          </label>
        )}
        {mode !== "recover" && (!twoStep || onPasswordStep) && (
          <label className="field">
            <span className="auth-label-row">
              <span className="field-label">Contraseña</span>
              {mode !== "signup" && toggle}
            </span>
            <input
              ref={passwordInput}
              type={showPassword ? "text" : "password"}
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
              minLength={mode === "login" ? undefined : 10}
              maxLength={128}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
            />
            {fieldError("password")}
            {mode === "signup" && (
              <span id="password-requirements" className="muted">
                Mínimo 10 caracteres. Una frase larga es mejor.
              </span>
            )}
            {rules && (
              <ul id="password-requirements" className="auth-rules">
                {rules.map((rule) => (
                  <li key={rule.text} data-ok={rule.ok ? "" : undefined}>
                    {rule.ok ? (
                      <Check size={16} aria-hidden="true" />
                    ) : (
                      <Circle size={16} aria-hidden="true" />
                    )}
                    {rule.text}
                    <span className="visually-hidden">
                      {rule.ok ? " (cumple)" : " (falta)"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </label>
        )}
        {mode === "login" && onPasswordStep && message}
        {choosing && (
          <label className="field">
            <span className="field-label">Repetí la contraseña</span>
            <input
              type={showPassword ? "text" : "password"}
              name="passwordConfirm"
              {...input("passwordConfirm")}
              aria-label="Repetí la contraseña"
              autoComplete="new-password"
              maxLength={128}
              required
            />
            {fieldError("passwordConfirm")}
          </label>
        )}
        {mode === "signup" && (
          <label className="check">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={(e) =>
                dispatchShow({ type: "toggle", checked: e.target.checked })
              }
            />
            Mostrar contraseñas
          </label>
        )}
        {mode === "update" && (
          <Link href="/recuperar" className="auth-help">
            ¿El enlace venció? Pedí uno nuevo
          </Link>
        )}
        {/* The message sits with the button, so it is in view after sending. */}
        <div className={mode === "login" ? "auth-actions" : "auth-actions bar"}>
          {!(mode === "login" && onPasswordStep) && message}
          <Button disabled={pending}>{buttonText}</Button>
        </div>
      </form>
      {googleEnabled && mode === "signup" && <GoogleSignInButton />}
      <div className="auth-links">
        {mode === "login" && onPasswordStep && (
          <Link href="/recuperar">Olvidé mi contraseña</Link>
        )}
        {mode === "login" && (
          <>
            <span className="muted">
              {onPasswordStep ? "¿Primera vez?" : "¿No tenés cuenta?"}{" "}
              <Link href="/registro">Crear cuenta</Link>
            </span>
            <Link href="/">Ver agenda de reuniones</Link>
          </>
        )}
      </div>
    </section>
  );
}

// The two rules of a new password, as ticks that switch on while typing. They
// come from the same pure policy the server applies (the leak lookup stays
// server-side and answers on save).
function passwordRules(password: string) {
  const issue = validateNewPassword({ password })?.issue;
  const typed = password.length > 0;
  return [
    { text: "10 caracteres o más", ok: typed && issue !== "length" },
    {
      text: "No es común",
      ok: typed && issue !== "length" && issue !== "common",
    },
  ];
}

function GoogleMark() {
  return (
    <svg
      className="google-mark"
      viewBox="0 0 48 48"
      width="18"
      height="18"
      aria-hidden="true"
    >
      <path
        fill="var(--google-red)"
        d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.5 13.7 17.8 9.5 24 9.5z"
      />
      <path
        fill="var(--google-blue)"
        d="M46.9 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.9c-.6 3-2.2 5.5-4.7 7.2l7.7 6c4.5-4.2 7-10.3 7-17.7z"
      />
      <path
        fill="var(--google-yellow)"
        d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-8-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z"
      />
      <path
        fill="var(--google-green)"
        d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.2 0-11.5-4.2-13.4-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z"
      />
    </svg>
  );
}

function GoogleSignInButton({
  lead = false,
  returnTo,
}: {
  lead?: boolean;
  returnTo?: string;
}) {
  const [state, action, pending] = useActionState(googleSignIn, {
    message: "",
  });
  return (
    <form
      onSubmit={revokeCopy}
      action={action}
      className={lead ? "auth-google lead" : "auth-google"}
    >
      {returnTo ? <input type="hidden" name="volver" value={returnTo} /> : null}
      {!lead && <p className="muted">o con Google</p>}
      <Button variant={lead ? "default" : "outline"} disabled={pending}>
        <GoogleMark />
        {pending ? "Abriendo Google…" : "Continuar con Google"}
      </Button>
      {state.message && (
        <p role="alert" className="notice error">
          {state.message}
        </p>
      )}
      <p className="muted">
        {lead ? "Un toque. Sin contraseña que recordar. " : ""}
        Google comparte tu nombre, correo y foto. No pedimos nada más.
      </p>
      {lead ? <p className="auth-divider muted">o con tu correo</p> : null}
    </form>
  );
}
