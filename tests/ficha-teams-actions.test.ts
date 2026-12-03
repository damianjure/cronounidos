import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  requireAccess: vi.fn(),
  rpc: vi.fn(),
  insert: vi.fn(),
  rows: {} as Record<string, unknown>,
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.requireAccess }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Error(`redirect:${url}`);
  }),
}));
import {
  addPersonToTeam,
  removePersonFromTeam,
  setPersonTeamRole,
} from "../src/app/(interno)/personas/[id]/actions";

const org = "00000000-0000-4000-8000-000000000001";
const user = "00000000-0000-4000-8000-000000000002";
const team = "00000000-0000-4000-8000-000000000003";
const other = "00000000-0000-4000-8000-000000000004";
const person = "00000000-0000-4000-8000-000000000005";
let admin = true;

function client() {
  return {
    rpc: async (name: string, args: Record<string, unknown>) => {
      if (name === "has_permission")
        return {
          data: args.p_permission === "administer" ? admin : true,
          error: null,
        };
      return m.rpc(name, args);
    },
    from: (table: string) => {
      const c: Record<string, unknown> = {};
      c.select = c.eq = c.neq = () => c;
      c.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve({ data: m.rows[table] ?? [], error: null }).then(ok);
      c.maybeSingle = async () => ({
        data: m.rows[table] ?? null,
        error: null,
      });
      c.insert = async (row: unknown) => m.insert(table, row);
      return c;
    },
  };
}
function form(extra: Record<string, string> = {}) {
  const f = new FormData();
  const base: Record<string, string> = {
    personId: person,
    userId: user,
    teamId: team,
    level: "responsible",
    expected: JSON.stringify({ [other]: "collaborator" }),
  };
  for (const [k, v] of Object.entries({ ...base, ...extra })) f.set(k, v);
  return f;
}
const ficha = `redirect:/personas/${person}`;

beforeEach(() => {
  vi.resetAllMocks();
  admin = true;
  m.rows = {
    memberships: { status: "approved" },
    profiles: { person_id: person },
    people: { id: person },
  };
  m.requireAccess.mockResolvedValue({
    state: "approved",
    orgId: org,
    client: client(),
  });
  m.rpc.mockResolvedValue({ data: { removed: true }, error: null });
  m.insert.mockResolvedValue({ error: null });
});

it("sets one team's role and keeps the other roles", async () => {
  await expect(setPersonTeamRole(form())).rejects.toThrow(`${ficha}?ok=ficha`);
  expect(m.rpc).toHaveBeenCalledWith("save_member_access_checked", {
    p_org: org,
    p_user: user,
    p_person: null,
    p_special: null,
    p_pastor: null,
    p_expected: { [other]: "collaborator" },
    p_areas: [
      { team: other, level: "collaborator" },
      { team, level: "responsible" },
    ],
  });
});

it("keeps the special role the account already has", async () => {
  m.rows.special_roles = { role: "admin" };
  await expect(setPersonTeamRole(form())).rejects.toThrow("ok=ficha");
  expect(m.rpc.mock.calls[0][1].p_special).toBe("admin");
});

it("never approves a pending account by giving it a role", async () => {
  m.rows.memberships = { status: "pending" };
  await expect(setPersonTeamRole(form())).rejects.toThrow("error=ficha");
  expect(m.rpc).not.toHaveBeenCalled();
});

it("refuses a role change from someone who is not Admin", async () => {
  admin = false;
  await expect(setPersonTeamRole(form())).rejects.toThrow("error=acceso");
  expect(m.rpc).not.toHaveBeenCalled();
});

it("refuses an account that belongs to another person", async () => {
  m.rows.profiles = { person_id: other };
  await expect(setPersonTeamRole(form())).rejects.toThrow("error=ficha");
  expect(m.rpc).not.toHaveBeenCalled();
});

it("adds the person to the team and then gives the role", async () => {
  await expect(addPersonToTeam(form())).rejects.toThrow("ok=ficha");
  expect(m.insert).toHaveBeenCalledWith("team_memberships", {
    org_id: org,
    team_id: team,
    person_id: person,
  });
  expect(m.rpc).toHaveBeenCalledWith(
    "save_member_access_checked",
    expect.anything(),
  );
});

it("adds to the team without a role when the person has no account", async () => {
  await expect(
    addPersonToTeam(form({ userId: "", level: "" })),
  ).rejects.toThrow(`${ficha}?ok=ficha`);
  expect(m.insert).toHaveBeenCalled();
  expect(m.rpc).not.toHaveBeenCalled();
});

it("does not give a role when joining the team failed", async () => {
  m.insert.mockResolvedValue({ error: { message: "x" } });
  await expect(addPersonToTeam(form())).rejects.toThrow("error=guardar");
  expect(m.rpc).not.toHaveBeenCalled();
});

it("asks for confirmation before removing from a team", async () => {
  await expect(removePersonFromTeam(form())).rejects.toThrow("error=confirmar");
  expect(m.rpc).not.toHaveBeenCalled();
});

it("takes the role away without leaving the team", async () => {
  await expect(
    setPersonTeamRole(
      form({ level: "", expected: JSON.stringify({ [team]: "responsible" }) }),
    ),
  ).rejects.toThrow("ok=ficha");
  expect(m.rpc).toHaveBeenCalledWith(
    "save_member_access_checked",
    expect.objectContaining({ p_areas: [] }),
  );
});

it("drops the Responsable role read now, not the one the page loaded", async () => {
  m.rows.area_roles = [
    { team_id: team, level: "responsible" },
    { team_id: other, level: "collaborator" },
  ];
  await expect(removePersonFromTeam(form({ confirmed: "1" }))).rejects.toThrow(
    "ok=ficha",
  );
  expect(m.rpc.mock.calls[0][0]).toBe("remove_team_member");
  expect(m.rpc).toHaveBeenCalledWith(
    "save_member_access_checked",
    expect.objectContaining({
      p_expected: { [team]: "responsible", [other]: "collaborator" },
      p_areas: [{ team: other, level: "collaborator" }],
    }),
  );
});

// A suspended account takes no role change, but the person can still be removed
// from the team, as before this screen.
it("removes a suspended Responsable from the team without touching the role", async () => {
  m.rows.area_roles = [{ team_id: team, level: "responsible" }];
  m.rows.memberships = { status: "suspended" };
  await expect(removePersonFromTeam(form({ confirmed: "1" }))).rejects.toThrow(
    "ok=ficha",
  );
  expect(m.rpc.mock.calls.map((c) => c[0])).toEqual(["remove_team_member"]);
});

it("removes nothing when the account belongs to another person", async () => {
  m.rows.area_roles = [{ team_id: team, level: "responsible" }];
  m.rows.profiles = { person_id: other };
  await expect(removePersonFromTeam(form({ confirmed: "1" }))).rejects.toThrow(
    "error=ficha",
  );
  expect(m.rpc).not.toHaveBeenCalled();
});
