import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  calls: [] as { name: string; args: Record<string, unknown> }[],
  fail: false,
  data: null as unknown,
  teams: null as { teamId: string }[] | null,
  error: "",
  code: "",
  failFrom: Infinity,
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
import { withCode } from "./helpers/db-error-variants";
import {
  authorizeProgramTeam,
  saveMemberFaculties,
  setTeamResponsible,
} from "../src/app/(interno)/mi-area/actions";

const org = "40000000-0000-4000-8000-000000000001";
const team = "40000000-0000-4000-8000-000000000002";
const user = "40000000-0000-4000-8000-000000000003";
beforeEach(() => {
  m.calls.length = 0;
  m.fail = false;
  m.data = null;
  m.teams = null;
  m.error = "";
  m.code = "";
  m.failFrom = Infinity;
  m.access.mockResolvedValue({
    state: "approved",
    orgId: org,
    client: {
      rpc: (name: string, args: Record<string, unknown>) => {
        m.calls.push({ name, args });
        return Promise.resolve({
          data: name === "list_manageable_teams" ? m.teams : m.data,
          error: m.error
            ? {
                code: m.code || withCode(m.error).code,
                message: m.error,
              }
            : m.fail || m.calls.length > m.failFrom
              ? { code: "42501", message: "Forbidden" }
              : null,
        });
      },
    },
  });
});
const form = (fields: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields))
    for (const one of Array.isArray(v) ? v : [v]) f.append(k, one);
  return f;
};

it("saves every faculty of the team in one go, unchecked ones off", async () => {
  await expect(
    saveMemberFaculties(form({ team, user, faculty: ["assign"] })),
  ).rejects.toThrow(`REDIRECT /mi-area/equipo?area=${team}&ok=facultades`);
  expect(
    m.calls.map((c) => [c.name, c.args.p_faculty, c.args.p_enabled]),
  ).toEqual([
    ["set_member_faculty", "assign", true],
    ["set_member_faculty", "confirm", false],
    ["set_member_faculty", "edit_roles", false],
    ["set_member_faculty", "manage_members", false],
  ]);
  expect(m.calls[0].args).toMatchObject({
    p_org: org,
    p_team: team,
    p_user: user,
  });
});

it("saves «manejar integrantes» on, and never offers it in the Programa team", async () => {
  await expect(
    saveMemberFaculties(form({ team, user, faculty: ["manage_members"] })),
  ).rejects.toThrow("ok=facultades");
  expect(
    m.calls.find((c) => c.args.p_faculty === "manage_members")?.args.p_enabled,
  ).toBe(true);
  m.calls.length = 0;
  await expect(
    saveMemberFaculties(
      form({ team, user, program: "1", faculty: ["manage_members"] }),
    ),
  ).rejects.toThrow("ok=facultades");
  expect(m.calls.map((c) => c.args.p_faculty)).not.toContain("manage_members");
});

it("offers the live control only when the form says it is the Programa team", async () => {
  await expect(
    saveMemberFaculties(
      form({ team, user, program: "1", faculty: ["operate_live"] }),
    ),
  ).rejects.toThrow("ok=facultades");
  expect(m.calls.map((c) => c.args.p_faculty)).toContain("operate_live");
});

it("stops at the first refusal and reports it", async () => {
  m.fail = true;
  await expect(
    saveMemberFaculties(form({ team, user, faculty: [] })),
  ).rejects.toThrow(`REDIRECT /mi-area/equipo?area=${team}&error=equipo`);
  expect(m.calls).toHaveLength(1);
});

it("tells the person when only some faculty changes were saved", async () => {
  m.failFrom = 1; // the second call is refused, the first already stuck
  await expect(
    saveMemberFaculties(form({ team, user, faculty: ["assign", "see"] })),
  ).rejects.toThrow(`error=facultades-parcial`);
  expect(m.calls.length).toBeGreaterThan(1);
});

it("rejects malformed ids before calling the database", async () => {
  await expect(
    saveMemberFaculties(form({ team: "x", user, faculty: [] })),
  ).rejects.toThrow("REDIRECT /mi-area/equipo?error=datos");
  expect(m.calls).toHaveLength(0);
});

it("does not claim to save faculties that did not change", async () => {
  await expect(
    saveMemberFaculties(
      form({
        team,
        user,
        had: "assign,confirm",
        faculty: ["confirm", "assign"],
      }),
    ),
  ).rejects.toThrow(`REDIRECT /mi-area/equipo?area=${team}&ok=sin-cambios`);
  expect(m.calls).toHaveLength(0);
  await expect(
    saveMemberFaculties(form({ team, user, had: "", faculty: ["assign"] })),
  ).rejects.toThrow("ok=facultades");
});

it("names and removes a Responsable through the database function", async () => {
  await expect(
    setTeamResponsible(form({ team, user, enabled: "on" })),
  ).rejects.toThrow(`REDIRECT /mi-area/equipo?area=${team}&ok=responsable`);
  await expect(
    setTeamResponsible(form({ team, user, confirmed: "1" })),
  ).rejects.toThrow(`REDIRECT /mi-area/equipo?area=${team}&ok=sin-responsable`);
  expect(m.calls.map((c) => [c.name, c.args.p_enabled])).toEqual([
    ["set_team_responsible", true],
    ["set_team_responsible", false],
  ]);
});

it("does not remove a Responsable without confirmation", async () => {
  await expect(setTeamResponsible(form({ team, user }))).rejects.toThrow(
    `REDIRECT /mi-area/equipo?area=${team}&error=confirmar`,
  );
  expect(m.calls).toHaveLength(0);
});

it("withdraws a pending proposal without asking for confirmation", async () => {
  m.data = "withdrawn";
  await expect(
    setTeamResponsible(form({ team, user, retire: "1" })),
  ).rejects.toThrow("ok=propuesta-retirada");
  expect(m.calls).toEqual([
    {
      name: "withdraw_team_responsible_proposal",
      args: { p_team: team, p_user: user },
    },
  ]);
});

it.each([
  ["accepted", "error=ya-acepto"],
  ["gone", "error=sin-propuesta"],
])(
  "says nothing changed when the proposal was %s meanwhile",
  async (result, flag) => {
    m.data = result;
    await expect(
      setTeamResponsible(form({ team, user, retire: "1" })),
    ).rejects.toThrow(`REDIRECT /mi-area/equipo?area=${team}&${flag}`);
  },
);

// Programa stops managing a team once it has a Responsable: that team's screen
// answers «No encontramos esta página», so the message goes to their own.
it.each([
  ["still manages", [team], `area=${team}&error=ya-acepto`],
  ["no longer manages", [], "error=ya-acepto-fuera"],
])(
  "lands where the accepted answer can be read when the person %s the team",
  async (_case, managed, query) => {
    m.data = "accepted";
    m.teams = managed.map((teamId) => ({ teamId }));
    await expect(
      setTeamResponsible(form({ team, user, retire: "1" })),
    ).rejects.toThrow(`REDIRECT /mi-area/equipo?${query}`);
  },
);

it("never reaches the removal function from «Retirar la propuesta»", async () => {
  m.data = "withdrawn";
  await expect(
    setTeamResponsible(form({ team, user, retire: "1", confirmed: "1" })),
  ).rejects.toThrow("ok=propuesta-retirada");
  expect(m.calls.map((c) => c.name)).not.toContain("set_team_responsible");
});

it("authorizes a team for Programa and revokes it", async () => {
  await expect(
    authorizeProgramTeam(form({ team, enabled: "on" })),
  ).rejects.toThrow(`REDIRECT /mi-area/equipo?area=${team}&ok=autorizado`);
  await expect(authorizeProgramTeam(form({ team }))).rejects.toThrow(
    "ok=autorizado",
  );
  expect(m.calls.map((c) => [c.name, c.args.p_enabled])).toEqual([
    ["authorize_program_team", true],
    ["authorize_program_team", false],
  ]);
});
