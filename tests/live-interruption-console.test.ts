import { expect, it } from "vitest";
import { liveInterruption } from "@/lib/live/model";
import { interruptionView } from "@/lib/live/interruption";

const none = liveInterruption.parse({
  pending: false,
  requestedByName: null,
  answer: null,
  secondsSinceRequest: null,
  canConfirm: false,
  isController: false,
});
const pending = (over: Record<string, unknown> = {}) =>
  liveInterruption.parse({
    pending: true,
    requestedByName: "Ana",
    answer: null,
    secondsSinceRequest: 10,
    canConfirm: false,
    isController: false,
    ...over,
  });

it("E15 T4: solo quien lidera ve la acción «Interrumpir jornada»", () => {
  expect(interruptionView(none, "running", true).canRequest).toBe(true);
  expect(interruptionView(none, "running", false).canRequest).toBe(false);
  expect(interruptionView(null, "running", true).canRequest).toBe(true);
});

it("E15 T4: sin vivo en curso no se puede pedir; interrumpida se muestra a todos", () => {
  expect(interruptionView(none, "ready", true).canRequest).toBe(false);
  const frozen = interruptionView(none, "interrupted", false);
  expect(frozen.kind).toBe("interrupted");
  expect(frozen.canRequest).toBe(false);
});

it("E15 T4: el controlador ve la solicitud con las dos opciones", () => {
  const v = interruptionView(pending({ isController: true }), "running", false);
  expect(v.kind).toBe("pending");
  expect(v.askController).toBe(true);
  expect(v.canConfirm).toBe(false);
});

it("E15 T4: «Interrupción pendiente» y confirmación solo si el servidor lo permite", () => {
  const waiting = interruptionView(pending(), "running", true);
  expect(waiting).toMatchObject({
    kind: "pending",
    askController: false,
    canConfirm: false,
    canCancel: true,
  });
  const ready = interruptionView(
    pending({ canConfirm: true, answer: "finish" }),
    "running",
    true,
  );
  expect(ready.canConfirm).toBe(true);
  expect(ready.needsChoice).toBe(false);
  expect(
    interruptionView(pending({ canConfirm: true }), "running", true)
      .needsChoice,
  ).toBe(true);
  // A reader without lead sees the banner but no buttons.
  expect(interruptionView(pending(), "running", false)).toMatchObject({
    kind: "pending",
    canCancel: false,
    canConfirm: false,
  });
});
