import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  person: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Error(`redirect:${url}`);
  }),
}));
import { addTeamMember } from "../src/app/(interno)/personas/actions";

const uuid = (n: number) =>
  `11111111-1111-4111-8111-${String(n).padStart(12, "0")}`;
const form = () => {
  const f = new FormData();
  f.set("teamId", uuid(1));
  f.set("personId", uuid(2));
  return f;
};
beforeEach(() => {
  vi.resetAllMocks();
  const chain: Record<string, unknown> = {};
  chain.select = () => chain;
  chain.eq = () => chain;
  chain.maybeSingle = m.person;
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      rpc: m.rpc,
      from: (table: string) => (table === "people" ? chain : {}),
    },
  });
  m.rpc.mockResolvedValue({ data: true, error: null });
});
it("una persona inactiva no se agrega a un equipo (ADM-12)", async () => {
  m.person.mockResolvedValue({ data: null, error: null });
  await expect(addTeamMember(form())).rejects.toThrow(/redirect:.*datos/);
  expect(m.rpc).not.toHaveBeenCalledWith("add_team_members", expect.anything());
});
it("una persona activa se agrega como siempre", async () => {
  m.person.mockResolvedValue({ data: { id: uuid(2) }, error: null });
  await expect(addTeamMember(form())).rejects.toThrow(/redirect:/);
  expect(m.rpc).toHaveBeenCalledWith("add_team_members", {
    p_org: "org",
    p_team: uuid(1),
    p_people: [uuid(2)],
  });
});
