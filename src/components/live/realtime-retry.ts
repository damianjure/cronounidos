/**
 * Reintento de la suscripción de tiempo real del vivo (VIVO, T2).
 *
 * El join del canal falla de forma intermitente (`odd/tasks/vivo-realtime.md`,
 * L11). Antes la consola se quedaba en sondeo de 10 s hasta recargar. El
 * reintento es puro y acotado: espera creciente con techo y máximo de intentos
 * consecutivos, para que un rechazo de autorización no se transforme en un
 * bucle de reconexión (S2, S3).
 */
export const REALTIME_RETRY_BASE_MS = 1000;
export const REALTIME_RETRY_MAX_MS = 30000;
export const REALTIME_RETRY_MAX_ATTEMPTS = 6;
/**
 * Espera antes del reintento `attempt` (0 es el primero) o `null` para darse por
 * vencido y dejar la consola en sondeo.
 */
export function realtimeRetryDelayMs(attempt: number): number | null {
  if (attempt < 0 || attempt >= REALTIME_RETRY_MAX_ATTEMPTS) return null;
  return Math.min(REALTIME_RETRY_MAX_MS, REALTIME_RETRY_BASE_MS * 2 ** attempt);
}
