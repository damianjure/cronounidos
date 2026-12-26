// What the ⋮ next to «Siguiente» offers, by role. Only actions that already
// exist in En vivo: no «Saltar» and no «Cambiar la duración» (no command).
export type LiveMenuAction =
  | "message"
  | "stage"
  | "note"
  | "handover"
  | "interrupt"
  | "sync"
  | "release"
  | "previous"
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
  /** There is a step to go back to (snapshot.previousStep). */
  canGoBack?: boolean;
  allDone: boolean;
  /** «Vista escenario» lives here for whoever has this menu; others keep a button. */
  stage?: boolean;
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
  if (input.running && input.holdsControl && input.canGoBack)
    more.unshift("previous");
  if (input.running && input.holdsControl) more.push("release");
  if (input.running && input.canClose && !input.allDone) more.push("close");
  const everyone: LiveMenuAction[] = ["message", "note"];
  if (input.stage) everyone.push("stage");
  return { everyone, leaders, more };
}
/** Text of the closing dialog: closing is irreversible and ends the running
 *  activity now. */
export function closeWarning(activeName: string | null) {
  const running = activeName ? `«${activeName}» termina ahora. ` : "";
  return `${running}Lo pendiente queda sin hacer.`;
}
