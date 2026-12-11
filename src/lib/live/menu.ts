// What the ⋮ next to «Siguiente» offers, by role. Only actions that already
// exist in En vivo: no «Saltar» and no «Cambiar la duración» (no command).
export type LiveMenuAction =
  | "message"
  | "note"
  | "handover"
  | "interrupt"
  | "sync"
  | "release"
  | "finish_block"
  | "close";
export type LiveMenuInput = {
  /** Programa or Admin (snapshot.canLead). */
  canLead: boolean;
  /** This console holds the control, so it may hand it over. */
  holdsControl: boolean;
  /** interruptionView(...).canRequest */
  canRequestInterruption: boolean;
  /** Closing the meeting (Responsable, Admin or confirmed Integrante). */
  canClose: boolean;
  running: boolean;
  allDone: boolean;
};
export function liveMenu(input: LiveMenuInput): {
  everyone: LiveMenuAction[];
  leaders: LiveMenuAction[];
  more: LiveMenuAction[];
} {
  const leaders: LiveMenuAction[] = [];
  if (input.canLead && input.holdsControl && input.running)
    leaders.push("handover");
  if (input.canRequestInterruption) leaders.push("interrupt");
  const more: LiveMenuAction[] = ["sync"];
  if (input.running) more.unshift("finish_block");
  if (input.running && input.holdsControl) more.push("release");
  if (input.running && input.canClose && !input.allDone) more.push("close");
  return { everyone: ["message", "note"], leaders, more };
}
/** Text of the closing dialog: closing is irreversible and ends the running
 *  activity now. */
export function closeWarning(activeName: string | null) {
  return `El cierre es irreversible. ${
    activeName
      ? `La actividad en curso («${activeName}») terminará ahora, a la hora del cierre. `
      : ""
  }Las actividades aún pendientes quedarán sin ejecutar. El feedback se programará desde el cierre efectivo, no desde la hora prevista.`;
}
