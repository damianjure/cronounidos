// V2 · etapa 7: guardado silencioso del borrador tras una pausa.
export const AUTOSAVE_DELAY_MS = 4000;

/**
 * Cuándo corresponde guardar solo: hay cambios, no hay otro guardado en curso,
 * el último guardado no falló (un fallo no se reintenta en bucle: queda a la
 * vista hasta que la persona guarde a mano; otros errores no cuentan) y no es la demostración.
 */
export function shouldAutosave(state: {
  dirty: boolean;
  busy: boolean;
  saveFailed: boolean;
  demo: boolean;
}) {
  return state.dirty && !state.busy && !state.saveFailed && !state.demo;
}
