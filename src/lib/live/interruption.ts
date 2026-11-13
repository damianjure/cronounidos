import type { LiveInterruption } from "./model";

export type InterruptionView = {
  kind: "none" | "pending" | "interrupted";
  canRequest: boolean;
  /** The controller must say whether the current activity ended or was interrupted. */
  askController: boolean;
  canConfirm: boolean;
  /** The confirmer picks what happens to the activity in progress. */
  needsChoice: boolean;
  canCancel: boolean;
  requestedByName: string | null;
  /** What the controller already answered, if anything. */
  answer: "finish" | "interrupt" | null;
};

// What the console shows about «Interrumpir jornada». The server decides who may
// confirm (get_live_interruption.canConfirm); this only shapes it for display.
export function interruptionView(
  interruption: LiveInterruption | null,
  status: "ready" | "running" | "interrupted" | "finished",
  canLead: boolean,
): InterruptionView {
  const base: InterruptionView = {
    kind: "none",
    canRequest: false,
    askController: false,
    canConfirm: false,
    needsChoice: false,
    canCancel: false,
    requestedByName: null,
    answer: null,
  };
  if (status === "interrupted") return { ...base, kind: "interrupted" };
  if (status !== "running") return base;
  if (!interruption?.pending) return { ...base, canRequest: canLead };
  return {
    ...base,
    kind: "pending",
    askController: interruption.isController && interruption.answer === null,
    canConfirm: canLead && interruption.canConfirm,
    needsChoice:
      canLead && interruption.canConfirm && interruption.answer === null,
    canCancel: canLead,
    requestedByName: interruption.requestedByName,
    answer: interruption.answer,
  };
}
