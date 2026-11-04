import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  calls: [] as { name: string; args: Record<string, unknown> }[],
  setError: false,
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
import { saveAreaSwitches } from "../src/app/(interno)/mi-area/actions";
import { areaSwitchNames } from "../src/lib/area-switches";

const team = "30000000-0000-4000-8000-000000000001";
beforeEach(() => {
  m.calls.length = 0;
  m.setError = false;
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      rpc: (name: string, args: Record<string, unknown>) => {
        m.calls.push({ name, args });
        if (name === "area_switch_states")
          return Promise.resolve({
            data: areaSwitchNames.map((s) => ({
              switch: s,
              enabled: s === "assign",
            })),
            error: null,
          });
        return Promise.resolve({
          data: null,
          error: m.setError ? { message: "Forbidden" } : null,
        });
      },
    },
  });
});
const form = (on: string[]) => {
  const f = new FormData();
  f.set("team", team);
  for (const s of on) f.set(s, "on");
  return f;
};

it("sends only the switches that changed", async () => {
  await expect(
    saveAreaSwitches(form(["assign", "operate_live"])),
  ).rejects.toThrow(/ok=interruptores/);
  const sets = m.calls
    .filter((c) => c.name === "set_area_switch")
    .map((c) => [c.args.p_switch, c.args.p_enabled]);
  expect(sets).toEqual([["operate_live", true]]);
});

it("turning everything off sends the one that was on", async () => {
  await expect(saveAreaSwitches(form([]))).rejects.toThrow(/ok=interruptores/);
  expect(
    m.calls
      .filter((c) => c.name === "set_area_switch")
      .map((c) => c.args.p_switch),
  ).toEqual(["assign"]);
});

it("a refusal from the database ends as an error redirect, not a success", async () => {
  m.setError = true;
  await expect(saveAreaSwitches(form(["confirm"]))).rejects.toThrow(
    /error=interruptores/,
  );
});

it("rejects a malformed team id without touching the database", async () => {
  const f = new FormData();
  f.set("team", "nope");
  await expect(saveAreaSwitches(f)).rejects.toThrow(/error=datos/);
  expect(m.calls).toEqual([]);
});
