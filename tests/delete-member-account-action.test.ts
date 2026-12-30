import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  requireAdmin: async () => ({ rpc: m.rpc }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
import { deleteMemberAccount } from "../src/app/(interno)/administracion/personas/actions";

const org = "60000000-0000-4000-8000-000000000001";
const user = "60000000-0000-4000-8000-000000000002";
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockResolvedValue({ data: null, error: null });
});

it("sin la confirmación marcada no llama a la base y vuelve a la ficha", async () => {
  await expect(
    deleteMemberAccount(form({ orgId: org, userId: user })),
  ).rejects.toThrow(
    `REDIRECT /personas/${user}?cuenta=1&error=eliminar-confirmar`,
  );
  expect(m.rpc).not.toHaveBeenCalled();
});

it("con la confirmación elimina por la función de la base y vuelve a Personas", async () => {
  await expect(
    deleteMemberAccount(form({ orgId: org, userId: user, confirm: "on" })),
  ).rejects.toThrow("REDIRECT /personas?ok=eliminada");
  expect(m.rpc).toHaveBeenCalledWith("delete_member_account", {
    p_org: org,
    p_user: user,
    p_confirm: true,
  });
});

it("si la base rechaza, vuelve a la ficha con error", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "Forbidden" } });
  await expect(
    deleteMemberAccount(form({ orgId: org, userId: user, confirm: "on" })),
  ).rejects.toThrow(`REDIRECT /personas/${user}?cuenta=1&error=eliminar`);
});
