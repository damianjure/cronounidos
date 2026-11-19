// State of "Guardar como plantilla de bloque". `busy` does not change during
// the call, so without this a second tap started a second save (3 taps made
// 3 templates). A tap while `saving` never starts another call.
export type TemplateSaveState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "saved"; message: string }
  | { status: "error"; message: string };

export type TemplateSaveEvent =
  | { type: "tap" }
  | { type: "done"; ok: boolean; message: string }
  | { type: "reset" };

export function templateSaveState(
  prev: TemplateSaveState,
  event: TemplateSaveEvent,
): { state: TemplateSaveState; startCall: boolean } {
  switch (event.type) {
    case "tap":
      if (prev.status === "saving") return { state: prev, startCall: false };
      return { state: { status: "saving" }, startCall: true };
    case "done":
      if (prev.status !== "saving") return { state: prev, startCall: false };
      return {
        state: {
          status: event.ok ? "saved" : "error",
          message: event.message,
        },
        startCall: false,
      };
    case "reset":
      return { state: { status: "idle" }, startCall: false };
  }
}
