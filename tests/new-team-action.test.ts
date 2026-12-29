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
    "read roles": ok([]),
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
      message: "El equipo quedó creado. Faltó guardar las funciones.",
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

  it("a retry stores only the roles the first try did not", async () => {
    replies["read roles"] = ok([{ name: "Guía" }]);
    const again = { name: "Jóvenes", roles: ["guia", "Puerta"], saved: team };
    expect((await createTeam(again)).ok).toBe(true);
    expect(m.insert.mock.calls).toEqual([
      ["roles", [{ org_id: org, team_id: team, name: "Puerta", active: true }]],
    ]);
    m.insert.mockClear();
    expect((await createTeam({ ...again, roles: ["Guía"] })).ok).toBe(true);
    expect(m.insert).not.toHaveBeenCalled();
    replies["read roles"] = bad("XX000");
    expect(await createTeam(again)).toMatchObject({ ok: false, saved: team });
  });

  it("creates nothing when it could not check the names in use", async () => {
    replies["read teams"] = bad("XX000");
    expect(await createTeam({ name: "musica", roles: [] })).toEqual({
      ok: false,
      message: "No se pudo crear el equipo. Reintentá.",
    });
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("limits the roles, not counting the empty one, and says so", async () => {
    const roles = Array.from({ length: 30 }, (_, i) => `Rol ${i}`);
    const send = (more: string) =>
      createTeam({ name: "Jóvenes", roles: [...roles, more] });
    expect((await send("")).ok).toBe(true);
    expect(await send("Otro")).toEqual({
      ok: false,
      message: "Hasta 30 funciones por vez.",
    });
  });

  it.each(["can_edit_team_list", "read people"])(
    "says the people are missing when «%s» fails, unless nobody is added",
    async (read) => {
      replies[read] = bad("XX000");
      const input = { name: "Jóvenes", roles: [] };
      expect(await createTeam(input)).toEqual({
        ok: false,
        message: "El equipo quedó creado. Faltó traer la lista de personas.",
        saved: team,
      });
      expect(await createTeam({ ...input, people: false })).toMatchObject({
        ok: true,
        people: null,
      });
    },
  );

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
