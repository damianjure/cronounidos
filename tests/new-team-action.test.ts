import { beforeEach, describe, expect, it, vi } from "vitest";

type Reply = { data: unknown; error: unknown };
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  insert: vi.fn(),
  read: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import {
  createTeam,
  joinTeam,
} from "@/app/(interno)/personas/new-team-actions";

const org = "40000000-0000-4000-8000-000000000001";
const team = "40000000-0000-4000-8000-000000000002";
const ana = "40000000-0000-4000-8000-000000000003";
const replies: Record<string, Reply> = {};
const ok = (data: unknown = null): Reply => ({ data, error: null });
const bad = (code: string): Reply => ({
  data: null,
  error: { code, message: "" },
});

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(replies, {
    create_team: ok(team),
    can_edit_team_list: ok(true),
    add_team_members: ok(),
    "read teams": ok([{ name: "Música" }]),
    "read people": ok([{ id: ana, first_name: "Ana", last_name: "Prueba" }]),
    "insert teams": ok({ id: team }),
    "insert roles": ok(),
  });
  m.rpc.mockImplementation(async (name: string) => replies[name]);
  m.access.mockResolvedValue({
    state: "approved",
    orgId: org,
    client: {
      rpc: m.rpc,
      from: (table: string) => {
        let kind = "read";
        const query = {
          select: () => query,
          eq: () => query,
          order: () => query,
          single: () => query,
          insert: (rows: unknown) => {
            kind = "insert";
            m.insert(table, rows);
            return query;
          },
          then: (done: (r: Reply) => unknown) =>
            Promise.resolve(replies[`${kind} ${table}`]!).then(done),
        };
        return query;
      },
    },
  });
});

describe("createTeam", () => {
  it("creates the team with its roles and says who can be added", async () => {
    expect(
      await createTeam({
        name: " Recepción ",
        roles: ["Puerta", " puerta ", "Sala", " "],
      }),
    ).toEqual({
      ok: true,
      team: { id: team, name: "Recepción" },
      people: [{ id: ana, name: "Ana Prueba" }],
    });
    expect(m.rpc).toHaveBeenCalledWith("create_team", {
      p_org: org,
      p_name: "Recepción",
    });
    expect(m.insert.mock.calls).toEqual([
      [
        "roles",
        [
          { org_id: org, team_id: team, name: "Puerta", active: true },
          { org_id: org, team_id: team, name: "Sala", active: true },
        ],
      ],
    ]);
  });

  it.each(["música", "MUSICA", " Musica "])(
    "refuses «%s» when «Música» exists",
    async (name) => {
      expect(await createTeam({ name, roles: [] })).toEqual({
        ok: false,
        message: "Ya hay un equipo con ese nombre.",
      });
      expect(m.rpc).not.toHaveBeenCalled();
    },
  );

  it("refuses an empty name without calling the database", async () => {
    expect(await createTeam({ name: "  ", roles: [] })).toEqual({
      ok: false,
      message: "Escribí un nombre.",
    });
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["23505", "Ya hay un equipo con ese nombre."],
    ["CU008", "Ese nombre está reservado. Elegí otro."],
    ["XX000", "No se pudo crear el equipo. Reintentá."],
  ])("says why a team was not created (%s)", async (code, message) => {
    replies.create_team = bad(code);
    expect(await createTeam({ name: "Jóvenes", roles: ["Guía"] })).toEqual({
      ok: false,
      message,
    });
    expect(m.insert).not.toHaveBeenCalled();
  });

  it("whoever could already create teams in Personas still can", async () => {
    replies.create_team = bad("42501");
    expect((await createTeam({ name: "Jóvenes", roles: [] })).ok).toBe(true);
    expect(m.insert).toHaveBeenCalledWith("teams", {
      org_id: org,
      name: "Jóvenes",
      active: true,
    });
    replies["insert teams"] = bad("42501");
    expect(await createTeam({ name: "Jóvenes", roles: [] })).toEqual({
      ok: false,
      message: "No tenés permiso para este cambio.",
    });
  });

  it("a failure in the roles keeps the team, and retrying never creates another", async () => {
    replies["insert roles"] = bad("XX000");
    const first = await createTeam({ name: "Jóvenes", roles: ["Guía"] });
    expect(first).toEqual({
      ok: false,
      message: "El equipo quedó creado. Faltó guardar los roles.",
      saved: team,
    });
    m.rpc.mockClear();
    replies["read teams"] = ok([{ name: "Jóvenes" }]);
    replies["insert roles"] = ok();
    const again = await createTeam({
      name: "Jóvenes",
      roles: ["Guía"],
      saved: team,
    });
    expect(again.ok).toBe(true);
    expect(m.rpc).not.toHaveBeenCalledWith("create_team", expect.anything());
  });

  it("roles that were saved but not confirmed count as saved", async () => {
    replies["insert roles"] = bad("23505");
    expect(
      (await createTeam({ name: "Jóvenes", roles: ["Guía"], saved: team })).ok,
    ).toBe(true);
  });

  it("offers nobody to who cannot edit the list of the new team", async () => {
    replies.can_edit_team_list = ok(false);
    expect(await createTeam({ name: "Jóvenes", roles: [] })).toMatchObject({
      ok: true,
      people: null,
    });
  });
});

describe("joinTeam", () => {
  it("adds the chosen people in one call", async () => {
    expect(await joinTeam({ team, people: [ana] })).toBe(true);
    expect(m.rpc).toHaveBeenCalledWith("add_team_members", {
      p_org: org,
      p_team: team,
      p_people: [ana],
    });
  });
  it("reports a refusal, and asks for at least one person", async () => {
    replies.add_team_members = bad("42501");
    expect(await joinTeam({ team, people: [ana] })).toBe(false);
    m.rpc.mockClear();
    expect(await joinTeam({ team, people: [] })).toBe(false);
    expect(m.rpc).not.toHaveBeenCalled();
  });
});
