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
import { saveDirectoryItem } from "../src/app/(interno)/personas/actions";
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
    message: expect.stringContaining("Conservamos los datos"),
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
