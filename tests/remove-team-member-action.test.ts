import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  maybeSingle: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc, from: m.from },
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
import { removeTeamMember } from "../src/app/(interno)/personas/actions";

const membership = "50000000-0000-4000-8000-000000000001";
const team = "50000000-0000-4000-8000-000000000002";
const person = "50000000-0000-4000-8000-000000000003";
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockImplementation(async (name: string) =>
    name === "can_edit_team_list"
      ? { data: true, error: null }
      : { data: { removed: true, removed_assignments: 1 }, error: null },
  );
  const chain: Record<string, unknown> = {};
  for (const k of ["select", "eq"]) chain[k] = () => chain;
  chain.maybeSingle = m.maybeSingle;
  m.from.mockReturnValue(chain);
  m.maybeSingle.mockResolvedValue({ data: { person_id: person }, error: null });
});

it("retira por la función de la base, que quita las asignaciones futuras y avisa", async () => {
  await expect(
    removeTeamMember(form({ id: membership, teamId: team, confirmed: "1" })),
  ).rejects.toThrow("REDIRECT /personas?ok=1&view=equipos");
  expect(m.rpc).toHaveBeenCalledWith("remove_team_member", {
    p_org: "org",
    p_team: team,
    p_person: person,
  });
});

it("no borra la fila directo: nunca llama a delete", async () => {
  await expect(
    removeTeamMember(form({ id: membership, teamId: team, confirmed: "1" })),
  ).rejects.toThrow();
  const chain = m.from.mock.results[0].value as Record<string, unknown>;
  expect(chain.delete).toBeUndefined();
});

it("si la fila no existe o la base falla, vuelve con error", async () => {
  m.maybeSingle.mockResolvedValue({ data: null, error: null });
  await expect(
    removeTeamMember(form({ id: membership, teamId: team, confirmed: "1" })),
  ).rejects.toThrow("REDIRECT /personas?error=guardar");
  m.maybeSingle.mockResolvedValue({ data: { person_id: person }, error: null });
  m.rpc.mockImplementation(async (name: string) =>
    name === "can_edit_team_list"
      ? { data: true, error: null }
      : { data: null, error: { message: "x" } },
  );
  await expect(
    removeTeamMember(form({ id: membership, teamId: team, confirmed: "1" })),
  ).rejects.toThrow("REDIRECT /personas?error=guardar");
});

it("explica cuando quien retira no puede quitar a un Responsable", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "can_edit_team_list"
      ? { data: true, error: null }
      : { data: null, error: { code: "CU523", message: "Responsible" } },
  );
  await expect(
    removeTeamMember(form({ id: membership, teamId: team, confirmed: "1" })),
  ).rejects.toThrow("REDIRECT /personas?error=responsable");
});
