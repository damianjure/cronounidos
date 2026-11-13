import type { LivePendingChanges } from "./model";

export type PendingChangesView = {
  show: boolean;
  notice: string;
  lines: string[];
  canApply: boolean;
  /** Why it cannot be applied now (null when it can). */
  blocked: string | null;
  /** Does the current activity need its own question? */
  currentQuestion: "none" | "changed" | "removed";
};

const hidden: PendingChangesView = {
  show: false,
  notice: "",
  lines: [],
  canApply: false,
  blocked: null,
  currentQuestion: "none",
};

// What the console says about program changes sent to the live (acta L1087-1116).
// The server decides who may apply (the one who controls now); this shapes it.
export function pendingChangesView(
  pending: LivePendingChanges | null,
  status: "ready" | "running" | "interrupted" | "finished",
): PendingChangesView {
  if (!pending?.pending || !pending.summary || status === "finished")
    return hidden;
  const s = pending.summary;
  const lines = [
    s.added.length ? `Se agregan: ${s.added.join(", ")}` : null,
    s.removed.length ? `Se quitan: ${s.removed.join(", ")}` : null,
    s.changed.length ? `Cambian: ${s.changed.join(", ")}` : null,
    s.reordered ? "Cambia el orden de las actividades" : null,
  ].filter((line): line is string => line !== null);
  const blocked =
    status !== "running"
      ? "La jornada está interrumpida: se pueden aplicar al reanudarla."
      : pending.isController
        ? null
        : "Los aplica quien controla el vivo. Tomá el control para aplicarlos.";
  return {
    show: true,
    notice: "Hay cambios del programa pendientes de aplicar",
    lines,
    canApply: blocked === null,
    blocked,
    currentQuestion: s.currentRemoved
      ? "removed"
      : s.currentChanged
        ? "changed"
        : "none",
  };
}
