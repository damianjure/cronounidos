import { expect, it } from "vitest";
import { liveReadFailure } from "@/lib/live/errors";

it("uses a permission-specific reason for Forbidden live reads", () => {
  expect(liveReadFailure("Forbidden: operator required")).toEqual({
    message: "No tenés permiso para operar esta reunión.",
    denied: true,
    unavailable: false,
  });
});

it("keeps unpublished meetings distinct from permission denials", () => {
  expect(liveReadFailure("Published meeting required")).toEqual({
    message: "No se pudo sincronizar la reunión. Revisá tu conexión y permisos.",
    denied: false,
    unavailable: true,
  });
});

it("keeps technical live read failures distinct from permission denials", () => {
  expect(liveReadFailure("database unavailable")).toEqual({
    message: "No se pudo sincronizar la reunión. Revisá tu conexión y permisos.",
    denied: false,
    unavailable: false,
  });
});
