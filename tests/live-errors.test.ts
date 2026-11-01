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
    message:
      "No se pudo sincronizar la reunión. Revisá tu conexión y permisos.",
    denied: false,
    unavailable: true,
  });
});

it("keeps technical live read failures distinct from permission denials", () => {
  expect(liveReadFailure("database unavailable")).toEqual({
    message:
      "No se pudo sincronizar la reunión. Revisá tu conexión y permisos.",
    denied: false,
    unavailable: false,
  });
});

it.each([
  "TypeError: fetch failed",
  "Failed to fetch",
  "FetchError: network timeout",
  "connect ECONNRESET 10.0.0.1:443",
])(
  "tells a lost connection apart from a permission or technical failure (%s)",
  (message) => {
    expect(liveReadFailure(message)).toEqual({
      message: "Sin conexión. Revisá tu internet.",
      denied: false,
      unavailable: false,
    });
  },
);

it("does not mistake a permission or publication error for a connection one", () => {
  expect(liveReadFailure("Forbidden").message).not.toMatch(/Sin conexión/);
  expect(liveReadFailure("Published meeting required").message).not.toMatch(
    /Sin conexión/,
  );
});
