import { it, expect, vi, afterEach } from "vitest";
import { logEvent } from "@/lib/log";
afterEach(() => vi.restoreAllMocks());
it("emits one JSON line with event, level and safe fields", () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  logEvent("error", "feedback_worker_failed", {
    status: 502,
    name: "TypeError",
  });
  expect(spy).toHaveBeenCalledTimes(1);
  const line = String(spy.mock.calls[0][0]);
  expect(line).not.toContain("\n");
  expect(JSON.parse(line)).toMatchObject({
    level: "error",
    event: "feedback_worker_failed",
    status: 502,
    name: "TypeError",
  });
});
it("drops PII-looking keys and email/token-like values", () => {
  const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
  logEvent("warn", "x", {
    email: "a@b.com",
    authorization: "Bearer abc",
    detail: "ficticio@example.invalid",
    ok: "plain",
  });
  const out = JSON.parse(String(spy.mock.calls[0][0]));
  expect(out.email).toBeUndefined();
  expect(out.authorization).toBeUndefined();
  expect(out.detail).toBe("[redacted]");
  expect(out.ok).toBe("plain");
});
it("describes errors by name only, never message", async () => {
  const { errorFields } = await import("@/lib/log");
  expect(errorFields(new TypeError("secret@x.com"))).toEqual({
    name: "TypeError",
  });
  expect(errorFields("boom")).toEqual({ name: "unknown" });
});
