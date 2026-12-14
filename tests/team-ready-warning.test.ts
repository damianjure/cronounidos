import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
import { markTeamReady } from "../src/app/(interno)/mi-area/equipo/actions";
import { missingWarning } from "../src/app/(interno)/mi-area/equipo/ready-warning";

const team = "70000000-0000-4000-8000-000000000001";
const meeting = "70000000-0000-4000-8000-000000000009";
const form = (confirmed: boolean) => {
  const f = new FormData();
  f.set("team", team);
  f.set("meeting", meeting);
  if (confirmed) f.set("confirmed", "1");
  return f;
};
const withTeam = (confirmedCount: number, required: number) =>
  m.rpc.mockImplementation(async (name: string) =>
    name === "team_ready_meetings"
      ? {
          data: [
            {
              meetingId: meeting,
              title: "Reunión",
              date: "2026-12-12",
              time: null,
              state: "building",
              confirmed: confirmedCount,
              required,
            },
          ],
          error: null,
        }
      : { data: null, error: null },
  );
const marks = () => m.rpc.mock.calls.filter(([n]) => n === "mark_team_ready");

beforeEach(() => vi.resetAllMocks());

it("refuses an incomplete team without confirmation and marks nothing", async () => {
  withTeam(0, 1);
  await expect(markTeamReady(form(false))).rejects.toThrow("error=faltan");
  expect(marks()).toHaveLength(0);
});

it("marks an incomplete team once confirmed", async () => {
  withTeam(0, 1);
  await expect(markTeamReady(form(true))).rejects.toThrow("ok=listo");
  expect(marks()).toHaveLength(1);
});

it("marks a complete team without confirmation", async () => {
  withTeam(2, 2);
  await expect(markTeamReady(form(false))).rejects.toThrow("ok=listo");
  expect(marks()).toHaveLength(1);
});

it("words the warning in singular and plural", () => {
  expect(missingWarning(1)).toBe("Falta 1 puesto. ¿Marcar listo igual?");
  expect(missingWarning(2)).toBe("Faltan 2 puestos. ¿Marcar listo igual?");
});

it("marked from «Equipo» returns there, with the same meeting", async () => {
  withTeam(0, 1);
  const data = form(false);
  data.set("back", "equipo");
  await expect(markTeamReady(data)).rejects.toThrow(
    /\/mi-area\?area=.+&meeting=.+&error=faltan/,
  );
});
