import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  requireAccess: vi.fn(),
  rpc: vi.fn(),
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
// «Asignar puestos» (has_permission assign) and «Manejar integrantes» / team list
// (can_edit_team_list) are different answers; each one is set on its own.
let assign = true;
let list = true;

function client() {
  return {
    rpc: async (name: string, args: Record<string, unknown>) => {
      if (name === "has_permission")
        return {
          data: args.p_permission === "administer" ? admin : assign,
          error: null,
        };
      if (name === "can_edit_team_list") return { data: list, error: null };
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
  assign = true;
  list = true;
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
});

it("sets one team's role and keeps the other roles", async () => {
  await expect(setPersonTeamRole(form())).rejects.toThrow(`${ficha}?ok=rol`);
  expect(m.rpc).toHaveBeenCalledWith("save_member_access_guarded", {
    p_org: org,
    p_user: user,
    p_person: null,
    p_special: null,
    p_expected_special: null,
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
  await expect(setPersonTeamRole(form())).rejects.toThrow("ok=rol");
  expect(m.rpc.mock.calls[0][1].p_special).toBe("admin");
  // Sent back as "what was read", so a removal in between refuses the save.
  expect(m.rpc.mock.calls[0][1].p_expected_special).toBe("admin");
});

it("says the roles changed when Admin was removed while saving", async () => {
  m.rows.special_roles = { role: "admin" };
  m.rpc.mockResolvedValue({
    error: { code: "CU527", message: "Roles changed" },
  });
  await expect(setPersonTeamRole(form())).rejects.toThrow("error=cambio");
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

it("adds through the database function and then raises the role", async () => {
  await expect(addPersonToTeam(form())).rejects.toThrow("ok=sumada");
  expect(m.rpc.mock.calls[0]).toEqual([
    "add_team_members",
    { p_org: org, p_team: team, p_people: [person] },
  ]);
  expect(m.rpc.mock.calls[1][0]).toBe("save_member_access_guarded");
  expect(m.rpc.mock.calls[1][1].p_expected).toEqual({
    [other]: "collaborator",
    [team]: "collaborator",
  });
});

it("needs no second write to add a member: the function already gives access", async () => {
  await expect(
    addPersonToTeam(form({ level: "collaborator" })),
  ).rejects.toThrow("ok=sumada");
  expect(m.rpc.mock.calls.map((c) => c[0])).toEqual(["add_team_members"]);
});

it("does not give a role when joining the team failed", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "x" } });
  await expect(addPersonToTeam(form())).rejects.toThrow("error=guardar");
  expect(m.rpc).toHaveBeenCalledOnce();
});

it("asks for confirmation before removing from a team", async () => {
  await expect(removePersonFromTeam(form())).rejects.toThrow("error=confirmar");
  expect(m.rpc).not.toHaveBeenCalled();
});

it("takes the role away without leaving the team, once confirmed", async () => {
  const fields = {
    level: "",
    expected: JSON.stringify({ [team]: "responsible" }),
  };
  await expect(setPersonTeamRole(form(fields))).rejects.toThrow(
    "error=confirmar",
  );
  expect(m.rpc).not.toHaveBeenCalled();
  await expect(
    setPersonTeamRole(form({ ...fields, confirmed: "1" })),
  ).rejects.toThrow("ok=rol");
  expect(m.rpc).toHaveBeenCalledWith(
    "save_member_access_guarded",
    expect.objectContaining({ p_areas: [] }),
  );
});

it("says there was nothing to save and writes nothing", async () => {
  await expect(
    setPersonTeamRole(
      form({ expected: JSON.stringify({ [team]: "responsible" }) }),
    ),
  ).rejects.toThrow("ok=sin-cambios");
  expect(m.rpc).not.toHaveBeenCalled();
});

it("removes with one database call, which also takes the access", async () => {
  await expect(removePersonFromTeam(form({ confirmed: "1" }))).rejects.toThrow(
    `${ficha}?ok=quitada`,
  );
  expect(m.rpc.mock.calls.map((c) => c[0])).toEqual(["remove_team_member"]);
});

it("explains that a Responsible cannot be removed by this person", async () => {
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "CU523", message: "Responsible" },
  });
  await expect(removePersonFromTeam(form({ confirmed: "1" }))).rejects.toThrow(
    "error=responsable",
  );
});

it("returns to the list when the removed person is no longer visible", async () => {
  m.rows.people = undefined;
  await expect(removePersonFromTeam(form({ confirmed: "1" }))).rejects.toThrow(
    "redirect:/personas?view=personas&ok=quitada",
  );
});

// F3.3: the roster of a team (add/remove people) follows `can_edit_team_list`,
// the rule of the database, not «asignar».
it("«Asignar puestos» alone does not add or remove people in a team list", async () => {
  assign = true;
  list = false;
  await expect(addPersonToTeam(form())).rejects.toThrow("error=acceso");
  await expect(removePersonFromTeam(form({ confirmed: "1" }))).rejects.toThrow(
    "error=acceso",
  );
  expect(m.rpc).not.toHaveBeenCalled();
});

it("«Manejar integrantes» alone adds and removes people in a team list", async () => {
  assign = false;
  list = true;
  await expect(addPersonToTeam(form())).rejects.toThrow("ok=sumada");
  expect(m.rpc.mock.calls[0][0]).toBe("add_team_members");
  m.rpc.mockClear();
  await expect(
    removePersonFromTeam(form({ confirmed: "1" })),
  ).rejects.toThrow();
  expect(m.rpc.mock.calls[0][0]).toBe("remove_team_member");
});
