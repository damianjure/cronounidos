// V2 · etapa 7: guardado silencioso del borrador tras una pausa.
export const AUTOSAVE_DELAY_MS = 4000;

/**
 * Cuándo corresponde guardar solo: hay cambios, no hay otro guardado en curso,
 * no hay un error pendiente (un fallo no se reintenta en bucle: queda a la vista
 * hasta que la persona guarde a mano) y no es la demostración.
 */
export function shouldAutosave(state: {
  dirty: boolean;
  busy: boolean;
  error: string;
  demo: boolean;
}) {
  return state.dirty && !state.busy && !state.error && !state.demo;
}
