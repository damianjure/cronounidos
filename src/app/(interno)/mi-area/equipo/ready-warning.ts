/** «Equipo listo» con el equipo incompleto: se deja marcar, pero avisando antes. */
export const missingWarning = (missing: number) =>
  missing === 1
    ? "Falta 1 puesto. ¿Marcar listo igual?"
    : `Faltan ${missing} puestos. ¿Marcar listo igual?`;
