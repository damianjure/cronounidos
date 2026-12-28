"use client";
import { SIGNUP_NOTE } from "@/lib/access-note";
import { revokeOfflineIdentity } from "@/lib/offline/identity";
import { Check, ChevronLeft, Circle, Eye, EyeOff, Mail } from "lucide-react";
import { validateNewPassword } from "@/lib/password-policy";
import Link from "next/link";
import { useFormFeedback } from "./form-feedback";
import { useState, useActionState, useReducer, useEffect, useRef } from "react";
import { passwordVisibility } from "@/lib/password-visibility";
import { valuesAfterAnswer, type AuthValues } from "@/lib/auth-form-values";
import { useHandSubmit } from "./action-form";
import { authAction, googleSignIn } from "@/app/auth/actions";
import { LoginField } from "./login-field";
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
  children,
}: {
  mode?: "login" | "signup" | "recover" | "update";
  googleEnabled?: boolean;
  /** F1-19: the path to come back to after signing in (validated on the server). */
  returnTo?: string;
  /** «Elegir nueva contraseña»: the account the link belongs to (display only). */
  accountEmail?: string | null;
  /** Login only: what the page has to say, shown above the form. */
  children?: React.ReactNode;
}) {
  const [values, setValues] = useState<AuthValues>({
    email: "",
    password: "",
    passwordConfirm: "",
  });
  // Login is one screen: email and password together, so password managers
  // fill both at once. The only check done before sending is the email's shape.
  const [emailProblem, setEmailProblem] = useState("");
  // Sent by hand: a native action resets the form, which unticked «Mostrar
  // contraseña» while the keys stayed visible (F1-05). A success clears the
  // password fields (F1-06); a mistake keeps what was typed.
  const [sends, setSends] = useState(0);
  // The address a recovery link was asked for: a failed resend keeps that screen.
  const [sentTo, setSentTo] = useState("");
  const { state, pending, onSubmit } = useHandSubmit(async (previous, data) => {
    const answer = await authAction(mode, previous, data);
    setValues((v) => valuesAfterAnswer(v, answer));
    if (answer.ok) {
      setSends((n) => n + 1);
      if (mode === "recover") setSentTo(String(data.get("email")).trim());
    }
    return answer;
  });
  const google = useActionState(googleSignIn, { message: "" });
  // An answer is about what was sent: editing a field puts its error away, and
  // «Usar otro correo» puts the «check your mail» screen away.
  const [edited, setEdited] = useState<Record<string, typeof state>>({});
  const [dismissed, setDismissed] = useState<typeof state | null>(null);
  const stale = (name: string) => edited[name] === state;
  const { ref: formRef, attrs, error: fieldError } = useFormFeedback(state);
  const [showPassword, dispatchShow] = useReducer(passwordVisibility, false);
  const choosing = mode === "signup" || mode === "update";
  const input = (name: keyof typeof values) => ({
    ...(stale(name) ? {} : attrs(name)),
    disabled: pending,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setValues((v) => ({ ...v, [name]: e.target.value }));
      setEdited((v) => ({ ...v, [name]: state }));
      if (name === "email") setEmailProblem("");
    },
  });
  const errorFor = (name: string) => (stale(name) ? null : fieldError(name));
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
        login: "Ingresar",
        signup: "Crear mi cuenta",
        recover: "Enviar enlace",
        update: "Guardar contraseña",
      }[mode];
  const rules = mode === "update" ? passwordRules(values.password) : null;
  const eyeToggle = (
    <button
      type="button"
      className="auth-eye"
      onClick={() => dispatchShow({ type: "toggle", checked: !showPassword })}
      aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
    >
      {showPassword ? (
        <EyeOff size={20} aria-hidden="true" />
      ) : (
        <Eye size={20} aria-hidden="true" />
      )}
    </button>
  );
  // A field error is said under its field; the box is for everything else.
  const message = state.message &&
    !state.fieldErrors &&
    state !== dismissed && (
      <p
        className={`form-message ${state.ok ? "" : "error"}`}
        tabIndex={-1}
        role={state.ok ? "status" : "alert"}
      >
        {state.message}
      </p>
    );
  const linkSentTo =
    sentTo ||
    (mode === "recover" && state.ok && state !== dismissed
      ? values.email.trim()
      : "");
  if (mode === "recover" && (sentTo || (state.ok && state !== dismissed)))
    return (
      <form method="post" onSubmit={onSubmit}>
        <input type="hidden" name="email" value={linkSentTo} />
        <RecoverSent
          key={sends}
          email={linkSentTo}
          pending={pending}
          problem={state.ok ? "" : state.message}
          onOtherEmail={() => {
            setDismissed(state);
            setSentTo("");
            setValues((v) => ({ ...v, email: "" }));
          }}
        />
      </form>
    );
  const form = (
    <section className={mode === "login" ? "auth-form" : "panel auth-form"}>
      {mode !== "login" && (
        <Link href="/ingresar" className="auth-back">
          <ChevronLeft size={18} aria-hidden="true" /> Ingresar
        </Link>
      )}
      <h1>{heading}</h1>
      {mode === "signup" && <p className="muted auth-copy">{SIGNUP_NOTE}</p>}
      {mode === "recover" && (
        <p className="muted auth-copy">
          Escribí tu correo y te mandamos un enlace.
        </p>
      )}
      {mode === "update" && accountEmail && (
        <p className="muted auth-copy">
          Para <strong>{accountEmail}</strong>
        </p>
      )}
      {mode === "login" && googleEnabled && (
        <GoogleSignInButton lead flow={google} returnTo={returnTo} />
      )}
      <form
        method="post"
        noValidate
        onSubmit={(event) => {
          if (mode === "login") {
            const field = event.currentTarget.elements.namedItem("email");
            if (field instanceof HTMLInputElement && !field.checkValidity()) {
              event.preventDefault();
              setEmailProblem("Ingresá un correo válido.");
              return;
            }
            setEmailProblem("");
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
              autoComplete={mode === "login" ? "username" : "email"}
              required
              maxLength={254}
            />
            {errorFor("email") ??
              (emailProblem ? (
                <span className="field-error" role="alert">
                  {emailProblem}
                </span>
              ) : null)}
          </label>
        )}
        {mode !== "recover" && (
          <label className="field">
            <span className="auth-label-row">
              <span className="field-label">Contraseña</span>
              {mode === "login" ? (
                <Link href="/recuperar" className="auth-forgot">
                  Olvidé mi contraseña
                </Link>
              ) : null}
            </span>
            <span className={mode !== "signup" ? "auth-pass" : undefined}>
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                {...input("password")}
                aria-label="Contraseña"
                aria-describedby={
                  [
                    input("password")["aria-describedby"],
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
              {mode !== "signup" && eyeToggle}
            </span>
            {errorFor("password")}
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
            {errorFor("passwordConfirm")}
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
          <p className="muted auth-note">
            Al guardar, se cierran tus sesiones en otros dispositivos.
          </p>
        )}
        {mode === "update" && (
          <Link href="/recuperar" className="auth-help">
            ¿El enlace venció? Pedí uno nuevo
          </Link>
        )}
        {/* The message sits with the button, so it is in view after sending. */}
        <div className={mode === "login" ? "auth-actions" : "auth-actions bar"}>
          {message}
          {/* One filled button per screen: with Google on, Google is it. */}
          <Button
            variant={mode === "login" && googleEnabled ? "outline" : "default"}
            disabled={pending}
          >
            {buttonText}
          </Button>
        </div>
      </form>
      {googleEnabled && mode === "signup" && (
        <GoogleSignInButton flow={google} />
      )}
      <div className="auth-links">
        {mode === "login" && (
          <>
            <span className="muted">
              ¿No tenés cuenta? <Link href="/registro">Crear cuenta</Link>
            </span>
          </>
        )}
      </div>
    </section>
  );
  if (mode !== "login") return form;
  return (
    <div className="login">
      <LoginField email={values.email} entering={pending || google[2]} />
      <div className="login-side">
        {children}
        {form}
      </div>
    </div>
  );
}

const RESEND_SECONDS = 60; // Supabase refuses a second link sooner.

export function RecoverSent({
  email,
  pending,
  problem,
  onOtherEmail,
}: {
  email: string;
  pending: boolean;
  /** Why the last resend failed; empty when it did not. */
  problem?: string;
  onOtherEmail: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [wait, setWait] = useState(RESEND_SECONDS);
  useEffect(() => {
    heading.current?.focus();
    // Against a deadline: phones pause timers while the mail app is in front.
    const until = Date.now() + RESEND_SECONDS * 1000;
    const timer = setInterval(
      () => setWait(Math.max(0, Math.ceil((until - Date.now()) / 1000))),
      1000,
    );
    return () => clearInterval(timer);
  }, []);
  return (
    <section className="panel auth-form auth-sent">
      <Mail size={32} aria-hidden="true" />
      <h1 ref={heading} tabIndex={-1}>
        Revisá tu correo
      </h1>
      <p className="muted">
        Si <strong>{email}</strong> tiene cuenta, te llega un enlace. Mirá
        también en Spam.
      </p>
      {problem && (
        <p className="form-message error" role="alert">
          {problem}
        </p>
      )}
      {/* The design-system Button submits the surrounding form. */}
      <Button type="submit" variant="outline" disabled={pending || wait > 0}>
        {pending
          ? "Procesando…"
          : wait > 0
            ? `Reenviar en ${wait} s`
            : "Reenviar enlace"}
      </Button>
      {/* Not while resending: the answer would bring this screen back. */}
      <button
        type="button"
        className="auth-show"
        disabled={pending}
        onClick={onOtherEmail}
      >
        Usar otro correo
      </button>
      <Link href="/ingresar" className="auth-back">
        Volver a Ingresar
      </Link>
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
  flow: [state, action, pending],
  returnTo,
}: {
  lead?: boolean;
  /** Held by the form: the login's field also shows that Google is opening. */
  flow: [{ message: string }, (form: FormData) => void, boolean];
  returnTo?: string;
}) {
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
        {lead
          ? "Google solo nos da tu nombre, correo y foto."
          : "Google comparte tu nombre, correo y foto. No pedimos nada más."}
      </p>
      {lead ? <p className="auth-divider muted">o con tu correo</p> : null}
    </form>
  );
}
