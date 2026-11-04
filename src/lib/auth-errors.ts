// A Supabase Auth failure that says nothing about the session itself: the
// server could not be reached (supabase-js reports network errors as
// AuthRetryableFetchError with status 0), answered 5xx or rate-limited us (429). Treating these as
// "signed out" would send a volunteer to the login form and wipe the offline
// copy over a blip.
export function authUnavailable(
  error: { name?: string; status?: number } | null | undefined,
) {
  if (!error) return false;
  return (
    error.name === "AuthRetryableFetchError" ||
    error.status === 0 ||
    error.status === 429 ||
    (error.status !== undefined && error.status >= 500)
  );
}

// What the person should read for a Supabase Auth failure. The raw message
// never reaches the screen. «Ya existe ese correo» is deliberately not here:
// sign-up must not reveal whether an address has an account.
export function authFailureMessage(
  error:
    | { code?: string; message?: string; reasons?: readonly string[] }
    | null
    | undefined,
  fallback: string,
) {
  switch (error?.code) {
    case "weak_password":
      return error.reasons?.includes("pwned")
        ? "Esa contraseña apareció en filtraciones de datos. Elegí otra."
        : error.reasons?.includes("length")
          ? "La contraseña es demasiado corta. Usá al menos 10 caracteres."
          : "Esa contraseña es demasiado débil. Probá con una frase más larga.";
    case "same_password":
      return "La nueva contraseña tiene que ser distinta de la actual.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Hubo demasiados intentos. Esperá unos minutos y probá de nuevo.";
    case "otp_expired":
    case "flow_state_expired":
    case "reauthentication_needed":
    case "reauthentication_not_valid":
      return "El enlace venció. Pedí uno nuevo.";
    case "email_address_invalid":
      return "Revisá que el correo esté bien escrito.";
    case "signup_disabled":
    case "email_provider_disabled":
      return "El registro con correo no está disponible por ahora.";
    default:
      return fallback;
  }
}

// Same text, but a problem with the password itself comes back as a field error
// (next to the input, keeping what was typed); everything else (limits, an
// expired link, a service that is down) stays a plain message.
const PASSWORD_CODES = new Set(["weak_password", "same_password"]);
export function authFailure(
  error:
    | { code?: string; message?: string; reasons?: readonly string[] }
    | null
    | undefined,
  fallback: string,
): { message: string; fieldErrors?: { password: string } } {
  const text = authFailureMessage(error, fallback);
  return error?.code && PASSWORD_CODES.has(error.code)
    ? {
        message: "Revisá los campos indicados.",
        fieldErrors: { password: text },
      }
    : { message: text };
}
