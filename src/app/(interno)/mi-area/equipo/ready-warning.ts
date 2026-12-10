/** «Equipo listo» con el equipo incompleto: se deja marcar, pero avisando antes. */
export const missingWarning = (missing: number) =>
  `${missing === 1 ? "Te falta" : "Te faltan"} ${missing}, ¿marcar igual?`;
