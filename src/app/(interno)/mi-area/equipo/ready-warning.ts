/** Why «Marcar equipo listo» waits: same words as «Lista» in Preparación. */
export const tasksBlock = (missing: number) =>
  `Para marcar el equipo listo ${
    missing === 1
      ? "falta 1 tarea necesaria."
      : `faltan ${missing} tareas necesarias.`
  }`;
export const TASKS_BLOCKED =
  "Todavía hay tareas necesarias sin hacer: terminá esas primero.";

/** «Equipo listo» con el equipo incompleto: se deja marcar, pero avisando antes. */
export const missingWarning = (missing: number) =>
  missing === 1
    ? "Falta 1 puesto. ¿Marcar listo igual?"
    : `Faltan ${missing} puestos. ¿Marcar listo igual?`;
