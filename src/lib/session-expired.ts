// F1-19 (decisión del propietario, 19/11/2026): al vencerse la sesión, /ingresar
// dice «Tu sesión venció. Ingresá de nuevo.» y, al entrar, devuelve a la persona
// a donde estaba. Todo lo que decide está acá, sin servidor ni navegador.
export const SESSION_NOTICE = "Tu sesión venció. Ingresá de nuevo.";
/** `?aviso=sesion` de /ingresar. */
const SESSION_PARAM = "sesion";
/** Cabeceras que el proxy le pasa a las páginas (nunca las manda el navegador). */
export const EXPIRED_HEADER = "x-crono-expired";
export const PATH_HEADER = "x-crono-path";
/** Cookie corta que lleva la ruta de vuelta durante el ingreso con Google. */
export const RETURN_COOKIE = "crono-volver";

export function sessionNotice(aviso: string | undefined) {
  return aviso === SESSION_PARAM ? SESSION_NOTICE : null;
}

/** An application path that is safe to come back to after signing in. */
function safePath(path: unknown): path is string {
  if (typeof path !== "string" || path.length === 0 || path.length > 500)
    return false;
  if (!path.startsWith("/") || path.startsWith("//")) return false;
  if (path.includes("\\") || /[\u0000-\u001f\u007f]/.test(path)) return false;
  // Never loop through the login or the auth endpoints.
  return !/^\/(ingresar|auth|api)(?:[/?#]|$)/.test(path);
}

export function signInUrl(path: string | null | undefined, expired: boolean) {
  const base = expired ? `/ingresar?aviso=${SESSION_PARAM}` : "/ingresar";
  return safePath(path)
    ? `${base}${expired ? "&" : "?"}volver=${encodeURIComponent(path)}`
    : base;
}

/** Where a successful sign-in goes: the saved path, or Inicio. */
export function afterLoginPath(volver: unknown) {
  return safePath(volver) ? volver : "/inicio";
}

/**
 * The browser still holds a Supabase session cookie. If Auth then says there is
 * no user, the session expired (a person who never signed in has none).
 */
export function hasAuthCookie(cookies: { name: string; value: string }[]) {
  return cookies.some(
    (c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name) && c.value.length > 0,
  );
}
