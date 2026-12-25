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
import {
  missingWarning,
  tasksBlock,
} from "../src/app/(interno)/mi-area/equipo/ready-warning";

const team = "70000000-0000-4000-8000-000000000001";
const meeting = "70000000-0000-4000-8000-000000000009";
const form = (confirmed: boolean) => {
  const f = new FormData();
  f.set("team", team);
  f.set("meeting", meeting);
  if (confirmed) f.set("confirmed", "1");
  return f;
};
const task = (required: boolean, done: boolean) => ({
  id: "70000000-0000-4000-8000-000000000002",
  title: "Tarea ficticia",
  note: null,
  required,
  done,
  doneAt: null,
  doneByProduction: false,
  canClose: true,
  assignees: [],
});
const prep = (tasks: ReturnType<typeof task>[]) => ({
  meetingId: meeting,
  teamId: team,
  state: "pending",
  canManage: true,
  tasks,
});
const withTeam = (
  confirmedCount: number,
  required: number,
  tasks: ReturnType<typeof task>[] = [],
) =>
  m.rpc.mockImplementation(async (name: string) =>
    name === "list_area_prep"
      ? { data: prep(tasks), error: null }
      : name === "team_ready_meetings"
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

// Pasada en el celular (25/12/2026): se aceptaba con una tarea necesaria sin
// hacer, contra lo decidido el 05/12 y el 09/12/2026.
it("refuses a team with a necesaria task undone, even confirmed", async () => {
  withTeam(2, 2, [task(true, false), task(true, true)]);
  for (const confirmed of [false, true])
    await expect(markTeamReady(form(confirmed))).rejects.toThrow(
      "error=tareas",
    );
  expect(marks()).toHaveLength(0);
});

it("an optional task undone does not block", async () => {
  withTeam(2, 2, [task(false, false), task(true, true)]);
  await expect(markTeamReady(form(false))).rejects.toThrow("ok=listo");
  expect(marks()).toHaveLength(1);
});

it("without knowing the tasks, it marks nothing", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { code: "57014" } });
  await expect(markTeamReady(form(true))).rejects.toThrow("error=guardar");
  expect(marks()).toHaveLength(0);
});

it("says what is missing, in singular and plural", () => {
  expect(tasksBlock(1)).toBe(
    "Para marcar el equipo listo falta 1 tarea necesaria.",
  );
  expect(tasksBlock(2)).toBe(
    "Para marcar el equipo listo faltan 2 tareas necesarias.",
  );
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
