// F1-19 (decisión del propietario, 19/11/2026): al vencerse la sesión, /ingresar
// dice «Tu sesión venció. Ingresá de nuevo.» y, al entrar, devuelve a la persona
// a donde estaba. Todo lo que decide está acá, sin servidor ni navegador.
export const SESSION_NOTICE = "Tu sesión venció. Ingresá de nuevo.";
/** `?aviso=sesion` de /ingresar. */
const SESSION_PARAM = "sesion";
/** Cabeceras que el proxy le pasa a las páginas (nunca las manda el navegador). */
export const EXPIRED_HEADER = "x-crono-expired";
export const PATH_HEADER = "x-crono-path";
/**
 * Lo que el proxy averiguó de la sesión con `getUser()` (que consulta a Auth):
 * "valid" o "none". La página ya no repite esa consulta: con "valid" le alcanza
 * con verificar la firma del token (`getClaims()`), y con "none" la persona es
 * anónima aunque traiga un token firmado (sesión cerrada en otro lado).
 */
export const SESSION_HEADER = "x-crono-session";
/** Cookie corta que lleva la ruta de vuelta durante el ingreso con Google. */
export const RETURN_COOKIE = "crono-volver";

export function sessionNotice(aviso: string | undefined) {
  return aviso === SESSION_PARAM ? SESSION_NOTICE : null;
}

const BLOCKED = /^\/(ingresar|auth|api)(?:[/?#]|$)/;

/** An application path that is safe to come back to after signing in. */
function safePath(path: unknown): path is string {
  if (typeof path !== "string" || path.length === 0 || path.length > 500)
    return false;
  if (!path.startsWith("/") || path.startsWith("//")) return false;
  if (path.includes("\\") || /[\u0000-\u001f\u007f]/.test(path)) return false;
  // Never loop through the login or the auth endpoints, judged on the path the
  // browser will actually open: «..», «.» and their percent-encoded forms are
  // resolved first (`/x/../ingresar` is `/ingresar`).
  let resolved: string;
  try {
    resolved = new URL(path, "http://crono.invalid").pathname;
  } catch {
    return false;
  }
  return !BLOCKED.test(path) && !BLOCKED.test(resolved);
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
