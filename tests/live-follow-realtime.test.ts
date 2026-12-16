import { expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
const hookPath = "src/components/live/use-live-follow-refresh.ts";

it("el seguimiento en vivo usa el hook de actualización", () => {
  expect(read("src/components/live/live-follow.tsx")).toContain(
    "useLiveFollowRefresh(meetingId",
  );
});

it("el hook refresca la página ante cambios de estado y de control", () => {
  expect(existsSync(resolve(process.cwd(), hookPath))).toBe(true);
  const hook = read(hookPath);
  expect(hook).toContain('table: "meeting_live_state"');
  expect(hook).toContain("meeting_id=eq.${meetingId}");
  expect(hook).toContain('event: "live_state"');
  expect(hook).toContain('event: "live_control"');
  expect(hook).toContain("router.refresh()");
});

it("el sondeo de respaldo no es más rápido que el de la consola", () => {
  const hook = read(hookPath);
  // The console's polling lives in its sync hook.
  const console_ = read("src/components/live/use-live-sync.ts");
  const num = (s: string, n: string) =>
    Number(new RegExp(`const ${n} = (\\d+)`).exec(s)![1]);
  expect(num(hook, "POLL_MS")).toBeGreaterThanOrEqual(num(console_, "POLL_MS"));
  expect(num(hook, "POLL_WITH_REALTIME_MS")).toBeGreaterThanOrEqual(
    num(console_, "POLL_WITH_REALTIME_MS"),
  );
});

it("la consola sigue suscrita igual", () => {
  const c = read("src/components/live/use-live-sync.ts");
  expect(c).toContain('table: "meeting_live_state"');
  expect(c).toContain('event: "live_state"');
  expect(c).toContain('event: "live_control"');
  expect(c).toContain("postgres_changes_options: { wait: true }");
});
