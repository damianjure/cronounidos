import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * The live console used to mark the realtime channel healthy only when the
 * `system` event arrived, which it often does not; the pill then stayed on
 * «Actualización cada 10 s» with a channel that was actually subscribed.
 * `wait: true` makes the server verify the subscription before confirming, so
 * SUBSCRIBED already proves it.
 */
const source = readFileSync(
  // The console's Realtime subscription lives in its sync hook.
  resolve(process.cwd(), "src/components/live/use-live-sync.ts"),
  "utf8",
);
// The postgres_changes subscription and its callback, up to the Broadcast one.
const pg = source.slice(
  source.indexOf(".subscribe((status) => {"),
  source.indexOf("// Prototype: private Broadcast channel"),
);

it("marca el canal como sano cuando la suscripción se confirma", () => {
  expect(pg).toContain('status === "SUBSCRIBED"');
  expect(pg).toContain("realtimeOk.current = true");
  expect(pg).toContain("setRealtime(true)");
});

it("sigue degradando a sondeo cuando la suscripción no se confirma", () => {
  expect(pg).toContain('"realtime_fallback"');
  expect(pg).toContain("realtimeOk.current = false");
  expect(pg).toContain("setRealtime(false)");
});

it("la verificación del servidor se sigue pidiendo", () => {
  expect(source).toContain("postgres_changes_options: { wait: true }");
});
