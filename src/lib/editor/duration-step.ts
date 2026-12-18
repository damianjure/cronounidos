// Editor de actividad (plan UI/UX 17/12/2026): «−» y «+» mueven los minutos de
// a 5. Desde un valor que no es múltiplo de 5 (12,5 min) llegan al múltiplo más
// cercano en esa dirección; el campo numérico sigue aceptando cualquier valor.
export const MINUTE_STEP = 5;
export const MAX_MINUTES = 1440;

/** Nueva duración en segundos (enteros) tras un paso de +1 o −1. */
export function stepMinutes(durationSeconds: number, direction: 1 | -1) {
  const minutes = durationSeconds / 60;
  const next =
    direction === 1
      ? (Math.floor(minutes / MINUTE_STEP) + 1) * MINUTE_STEP
      : (Math.ceil(minutes / MINUTE_STEP) - 1) * MINUTE_STEP;
  return Math.round(Math.min(MAX_MINUTES, Math.max(0, next)) * 60);
}
