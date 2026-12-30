import { expect, it } from "vitest";
import { liveReadFailure } from "@/lib/live/errors";

it("uses a permission-specific reason for Forbidden live reads", () => {
  expect(liveReadFailure({ code: "42501", message: "Forbidden" })).toEqual({
    message: "No tenés permiso para operar esta reunión.",
    denied: true,
    unavailable: false,
  });
});

it("keeps unpublished meetings distinct from permission denials", () => {
  expect(
    liveReadFailure({ code: "CU224", message: "Published meeting required" }),
  ).toEqual({
    message:
      "No se pudo sincronizar la reunión. Revisá la conexión y reintentá. Si sigue, avisá a Admin.",
    denied: false,
    unavailable: true,
  });
});

it("keeps technical live read failures distinct from permission denials", () => {
  expect(liveReadFailure({ message: "database unavailable" })).toEqual({
    message:
      "No se pudo sincronizar la reunión. Revisá la conexión y reintentá. Si sigue, avisá a Admin.",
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
    expect(liveReadFailure({ message })).toEqual({
      message: "Sin conexión. Revisá tu internet.",
      denied: false,
      unavailable: false,
    });
  },
);

it("does not mistake a permission or publication error for a connection one", () => {
  expect(
    liveReadFailure({ code: "42501", message: "Forbidden" }).message,
  ).not.toMatch(/Sin conexión/);
  expect(
    liveReadFailure({ code: "CU224", message: "Published meeting required" })
      .message,
  ).not.toMatch(/Sin conexión/);
});

it.each([
  "canceling statement due to statement timeout",
  "canceling statement due to lock timeout",
  "no se encontró la configuración de network del equipo",
])("does not call a server-side failure a lost connection (%s)", (message) => {
  expect(liveReadFailure({ message }).message).toBe(
    "No se pudo sincronizar la reunión. Revisá la conexión y reintentá. Si sigue, avisá a Admin.",
  );
});
it.each([
  "NetworkError when attempting to fetch resource.",
  "Load failed",
  "connect ETIMEDOUT 10.0.0.1:443",
])("still recognizes browser and socket wording (%s)", (message) => {
  expect(liveReadFailure({ message }).message).toBe(
    "Sin conexión. Revisá tu internet.",
  );
});
