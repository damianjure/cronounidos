import { it, expect, vi, afterEach } from "vitest";
const { access } = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("@/lib/auth", () => ({ accessContext: access }));
import { POST } from "@/app/api/client-event/route";
import { sendClientEvent, resetClientEventThrottle } from "@/lib/client-beacon";
function post(body: unknown, raw?: string) {
  return new Request("https://crono.example.invalid/api/client-event", {
    method: "POST",
    body: raw ?? JSON.stringify(body),
  });
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  access.mockReset();
  resetClientEventThrottle();
});
it("rejects callers without an approved session", async () => {
  access.mockResolvedValue({ state: "anonymous" });
  const log = vi.spyOn(console, "warn").mockImplementation(() => {});
  expect((await POST(post({ event: "client_error" }))).status).toBe(401);
  expect(log).not.toHaveBeenCalled();
});
it("logs a valid event as one PII-free line", async () => {
  access.mockResolvedValue({ state: "approved" });
  const log = vi.spyOn(console, "warn").mockImplementation(() => {});
  const res = await POST(
    post({ event: "realtime_fallback", area: "live", email: "a@b.com" }),
  );
  expect(res.status).toBe(204);
  const line = JSON.parse(String(log.mock.calls[0][0]));
  expect(line).toMatchObject({ event: "realtime_fallback", area: "live" });
  expect(line.email).toBeUndefined();
});
it("rejects unknown events, bad JSON and oversized bodies", async () => {
  access.mockResolvedValue({ state: "approved" });
  expect((await POST(post({ event: "other" }))).status).toBe(400);
  expect((await POST(post(null, "{not json"))).status).toBe(400);
  expect((await POST(post({ event: "client_error", name: "x".repeat(5000) }))).status).toBe(400);
});
it("client beacon throttles repeated events and never throws", () => {
  const send = vi.fn(() => true);
  vi.stubGlobal("navigator", { sendBeacon: send });
  sendClientEvent("realtime_fallback", { area: "live" });
  sendClientEvent("realtime_fallback", { area: "live" });
  expect(send).toHaveBeenCalledTimes(1);
  vi.stubGlobal("navigator", {
    sendBeacon: () => {
      throw new Error("x");
    },
  });
  expect(() => sendClientEvent("client_error")).not.toThrow();
});
