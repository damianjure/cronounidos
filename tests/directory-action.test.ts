import { beforeEach, it, expect, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  insert: vi.fn(),
  from: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Error(`redirect:${url}`);
  }),
}));
import {
  deleteDirectoryItem,
  saveDirectoryItem,
} from "../src/app/(interno)/personas/actions";
function team(name = "Equipo ficticio") {
  const f = new FormData();
  f.set("kind", "teams");
  f.set("name", name);
  f.set("active", "on");
  return f;
}
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc, from: m.from },
  });
  m.rpc.mockResolvedValue({ data: true, error: null });
  m.from.mockReturnValue({ insert: m.insert });
  m.insert.mockResolvedValue({ error: null });
});
it("returns field errors without redirect or mutation", async () => {
  expect(await saveDirectoryItem({ message: "" }, team("  "))).toMatchObject({
    fieldErrors: { name: expect.any(String) },
  });
  expect(m.from).not.toHaveBeenCalled();
});
it("retains context by returning failures instead of redirecting", async () => {
  m.insert.mockResolvedValue({ error: { message: "private database detail" } });
  const result = await saveDirectoryItem({ message: "" }, team());
  expect(result).toEqual({
    message: expect.stringContaining("Tus datos siguen acá"),
  });
  expect(JSON.stringify(result)).not.toContain("private database");
  expect(m.rpc).toHaveBeenCalledWith("has_permission", {
    p_org: "org",
    p_permission: "edit_roles",
    p_team: null,
  });
});
it("denies missing permission before mutation", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  expect(await saveDirectoryItem({ message: "" }, team())).toMatchObject({
    message: expect.stringContaining("No tenés permiso"),
  });
  expect(m.from).not.toHaveBeenCalled();
});
it("revalidates success in place", async () => {
  expect(await saveDirectoryItem({ message: "" }, team())).toEqual({
    ok: true,
    message: "Directorio actualizado.",
  });
  expect(m.revalidate).toHaveBeenCalledWith("/personas");
});
const LOCKED_ERROR = { code: "42501", message: "Base team is locked" };
const TEAM_ID = "11111111-1111-4111-8111-111111111111";
function chain(error: unknown) {
  const end = {
    select: () => ({ maybeSingle: async () => ({ data: null, error }) }),
  };
  const eq: () => unknown = () => ({ eq, ...end });
  return { update: () => ({ eq }), delete: () => ({ eq }) };
}
it("explains why a base team cannot be edited instead of the generic failure", async () => {
  m.from.mockReturnValue(chain(LOCKED_ERROR));
  const f = team("Multimedia y luces");
  f.set("id", TEAM_ID);
  const result = await saveDirectoryItem({ message: "" }, f);
  expect(result).toEqual({
    message: expect.stringContaining("equipo base"),
  });
  expect(JSON.stringify(result)).not.toContain("Tus datos siguen acá");
  expect(JSON.stringify(result)).not.toContain("Base team is locked");
});
it("keeps the generic failure for other 42501 errors", async () => {
  m.from.mockReturnValue(
    chain({
      code: "42501",
      message: "new row violates row-level security policy",
    }),
  );
  const f = team();
  f.set("id", TEAM_ID);
  expect(await saveDirectoryItem({ message: "" }, f)).toEqual({
    message: expect.stringContaining("Tus datos siguen acá"),
  });
});
it("redirects a refused base-team delete to its own notice", async () => {
  m.from.mockReturnValue(chain(LOCKED_ERROR));
  const f = new FormData();
  f.set("kind", "teams");
  f.set("id", TEAM_ID);
  await expect(deleteDirectoryItem(f)).rejects.toThrow(
    "redirect:/personas?error=bloqueado",
  );
});
it("says that only Admin archives or deletes a team with a Responsable", async () => {
  m.from.mockReturnValue(
    chain({ code: "42501", message: "Led team is locked" }),
  );
  const f = team();
  f.set("id", TEAM_ID);
  f.delete("active");
  expect(await saveDirectoryItem({ message: "" }, f)).toEqual({
    message:
      "Solo Admin puede desactivar un equipo que tiene Responsable o una propuesta en espera.",
  });
  await expect(deleteDirectoryItem(f)).rejects.toThrow(
    "redirect:/personas?error=con-responsable",
  );
});
it.each(["teams", "people"])(
  "a locked box leaves «active» out of the update: %s",
  async (kind) => {
    const update = vi.fn();
    const eq: () => unknown = () => ({
      eq,
      select: () => ({
        maybeSingle: async () => ({ data: { id: TEAM_ID }, error: null }),
      }),
    });
    update.mockReturnValue({ eq });
    m.from.mockReturnValue({ update });
    const f = new FormData();
    f.set("kind", kind);
    f.set("id", TEAM_ID);
    f.set("name", "Jóvenes");
    f.set("firstName", "Ana");
    f.set("lastName", "Ficticia");
    f.set("activeLocked", "1");
    expect(await saveDirectoryItem({ message: "" }, f)).toMatchObject({
      ok: true,
    });
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][0]).not.toHaveProperty("active");
  },
);
it("keeps ?error=uso for other delete failures", async () => {
  m.from.mockReturnValue(chain({ code: "23503", message: "foreign key" }));
  const f = new FormData();
  f.set("kind", "teams");
  f.set("id", TEAM_ID);
  await expect(deleteDirectoryItem(f)).rejects.toThrow(
    "redirect:/personas?error=uso",
  );
});

const ROLE_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_ROLE = "33333333-3333-4333-8333-333333333333";
const REPEATED = {
  message: "Ya existe una función con ese nombre en este equipo.",
};
function role(name: string, id?: string) {
  const f = new FormData();
  f.set("kind", "roles");
  f.set("teamId", TEAM_ID);
  f.set("name", name);
  f.set("active", "on");
  if (id) f.set("id", id);
  return f;
}
/** The team's roles as read, and what each write received. */
function rolesTable(rows: { id: string; name: string }[], error?: unknown) {
  const filters: unknown[][] = [];
  const update = vi.fn();
  const read = Object.assign(
    Promise.resolve(
      error ? { data: null, error } : { data: rows, error: null },
    ),
    {
      eq: (...args: unknown[]) => {
        filters.push(args);
        return read;
      },
    },
  );
  const write = {
    eq: () => write,
    select: () => ({
      maybeSingle: async () => ({ data: { id: ROLE_ID }, error: null }),
    }),
  };
  update.mockReturnValue(write);
  m.from.mockReturnValue({ select: () => read, insert: m.insert, update });
  return { filters, update };
}
it("refuses a role that only differs in accents or capitals", async () => {
  const { filters } = rolesTable([{ id: OTHER_ROLE, name: "Anfitrión" }]);
  expect(await saveDirectoryItem({ message: "" }, role("anfitrion"))).toEqual(
    REPEATED,
  );
  expect(m.insert).not.toHaveBeenCalled();
  // Only this team's roles count: another team may use the same name.
  expect(filters).toEqual([
    ["org_id", "org"],
    ["team_id", TEAM_ID],
  ]);
});
it("saves a role whose name is new in the team", async () => {
  rolesTable([{ id: OTHER_ROLE, name: "Anfitrión" }]);
  expect(await saveDirectoryItem({ message: "" }, role("Cámara"))).toEqual({
    ok: true,
    message: "Directorio actualizado.",
  });
  expect(m.insert).toHaveBeenCalledWith(
    expect.objectContaining({ name: "Cámara", team_id: TEAM_ID }),
  );
});
it("refuses renaming a role into another one, not fixing its own accent", async () => {
  const rows = [
    { id: ROLE_ID, name: "Camara" },
    { id: OTHER_ROLE, name: "Anfitrión" },
  ];
  const first = rolesTable(rows);
  expect(
    await saveDirectoryItem({ message: "" }, role("ANFITRION", ROLE_ID)),
  ).toEqual(REPEATED);
  expect(first.update).not.toHaveBeenCalled();
  const second = rolesTable(rows);
  expect(
    await saveDirectoryItem({ message: "" }, role("Cámara", ROLE_ID)),
  ).toMatchObject({ ok: true });
  expect(second.update).toHaveBeenCalled();
});
it("still edits a role that was already repeated, such as to deactivate it", async () => {
  const { update } = rolesTable([
    { id: ROLE_ID, name: "anfitrion" },
    { id: OTHER_ROLE, name: "Anfitrión" },
  ]);
  const f = role("anfitrion", ROLE_ID);
  f.delete("active");
  expect(await saveDirectoryItem({ message: "" }, f)).toMatchObject({
    ok: true,
  });
  expect(update).toHaveBeenCalledWith(
    expect.objectContaining({ active: false }),
  );
});
it("does not save a role when the team's roles cannot be read", async () => {
  rolesTable([], { message: "timeout" });
  expect(
    await saveDirectoryItem({ message: "" }, role("Cámara")),
  ).toMatchObject({ message: expect.stringContaining("Tus datos siguen acá") });
  expect(m.insert).not.toHaveBeenCalled();
});
it("stays in the team's Roles when a role in use cannot be deleted", async () => {
  m.from.mockReturnValue(chain({ code: "23503", message: "foreign key" }));
  const f = new FormData();
  f.set("kind", "roles");
  f.set("id", ROLE_ID);
  f.set("teamId", TEAM_ID);
  await expect(deleteDirectoryItem(f)).rejects.toThrow(
    `redirect:/personas?error=rol-uso&view=equipos&team=${TEAM_ID}&section=roles`,
  );
});

it("goes back to Equipos when a general role in use cannot be deleted", async () => {
  m.from.mockReturnValue(chain({ code: "23503", message: "foreign key" }));
  const f = new FormData();
  f.set("kind", "roles");
  f.set("id", ROLE_ID);
  await expect(deleteDirectoryItem(f)).rejects.toThrow(
    /redirect:\/personas\?error=rol-uso&view=equipos$/,
  );
});
