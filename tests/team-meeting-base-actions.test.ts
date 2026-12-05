import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  revalidate: vi.fn(),
  bases: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "org",
    client: {
      rpc: m.rpc,
      from: () => ({ select: () => ({ eq: m.bases }) }),
    },
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));
import {
  saveTeamMeetingBase,
  setTeamMeetingBaseArchived,
} from "../src/app/(interno)/mi-area/actions";

const TEAM = "60000000-0000-4000-8000-000000000001";
const BASE = "60000000-0000-4000-8000-000000000002";
const form = (values: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(values))
    for (const one of Array.isArray(v) ? v : [v]) f.append(k, one);
  return f;
};
const valid = {
  teamId: TEAM,
  name: "Ensayo",
  weekday: ["4"],
  start: "20:00",
};

beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockResolvedValue({ error: null });
  m.bases.mockResolvedValue({ data: [], error: null });
});

it("refuses a habitual meeting the team already has", async () => {
  m.bases.mockResolvedValue({
    data: [
      {
        id: BASE,
        name: "ensayo",
        team_id: TEAM,
        weekdays: [4],
        start_local_time: "20:00:00",
        archived_at: null,
      },
    ],
    error: null,
  });
  await expect(saveTeamMeetingBase(form(valid))).rejects.toThrow(
    `redirect:/mi-area/equipo?area=${TEAM}&error=repetida`,
  );
  expect(m.rpc).not.toHaveBeenCalled();
});

it("saves the team's habitual meeting and returns to that team", async () => {
  await expect(saveTeamMeetingBase(form(valid))).rejects.toThrow(
    `redirect:/mi-area/equipo?area=${TEAM}&ok=habitual`,
  );
  expect(m.rpc).toHaveBeenCalledWith("save_meeting_base", {
    p_org: "org",
    p_id: null,
    p_team: TEAM,
    p_name: "Ensayo",
    p_weekdays: [4],
    p_start: "20:00",
  });
});

it("never saves a general habitual meeting from a team screen", async () => {
  await expect(
    saveTeamMeetingBase(form({ ...valid, teamId: "" })),
  ).rejects.toThrow("error=datos");
  expect(m.rpc).not.toHaveBeenCalled();
});

it("reports a refusal from the database", async () => {
  m.rpc.mockResolvedValue({ error: { message: "Forbidden" } });
  await expect(saveTeamMeetingBase(form(valid))).rejects.toThrow(
    "error=habitual",
  );
  expect(m.revalidate).not.toHaveBeenCalled();
});

it("archives a habitual meeting", async () => {
  await expect(
    setTeamMeetingBaseArchived(form({ id: BASE, team: TEAM, archived: "yes" })),
  ).rejects.toThrow("ok=habitual");
  expect(m.rpc).toHaveBeenCalledWith("set_meeting_base_archived", {
    p_id: BASE,
    p_archived: true,
  });
});

it("stays on the team when the input is incomplete and says what to check", async () => {
  await expect(
    saveTeamMeetingBase(form({ ...valid, weekday: [] })),
  ).rejects.toThrow(`redirect:/mi-area/equipo?area=${TEAM}&error=dias`);
  expect(m.rpc).not.toHaveBeenCalled();
});
