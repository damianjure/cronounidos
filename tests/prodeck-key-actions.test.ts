import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ admin: vi.fn(), rpc: vi.fn(), again: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAdmin: m.admin }));
vi.mock("next/cache", () => ({ revalidatePath: m.again }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
import {
  regenerateProDeckKey,
  revokeProDeckKey,
} from "@/app/(interno)/administracion/iglesia/actions";

const org = "00000000-0000-4000-8000-000000000001";
const token = "a1".repeat(32);
beforeEach(() => {
  vi.resetAllMocks();
  m.admin.mockResolvedValue({ rpc: m.rpc });
});

it("hands over the new key once, in the answer", async () => {
  m.rpc.mockResolvedValue({ data: { token, version: 2 }, error: null });
  expect(await regenerateProDeckKey(org)).toEqual({
    ok: true,
    message: "Copiala ahora: no se vuelve a mostrar.",
    key: token,
  });
  expect(m.rpc).toHaveBeenCalledWith("regenerate_screen_key", { p_org: org });
  expect(m.again).toHaveBeenCalledWith("/administracion/iglesia");
});

it("revokes it", async () => {
  m.rpc.mockResolvedValue({ data: true, error: null });
  expect(await revokeProDeckKey(org)).toEqual({
    ok: true,
    message: "Clave anulada.",
  });
  expect(m.rpc).toHaveBeenCalledWith("revoke_screen_key", { p_org: org });
});

it("a refusal or a lost connection never looks like success", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "Forbidden" } });
  expect(await regenerateProDeckKey(org)).toMatchObject({ ok: false });
  expect(await revokeProDeckKey(org)).toMatchObject({ ok: false });
  m.rpc.mockRejectedValue(new Error("offline"));
  expect(await regenerateProDeckKey(org)).toMatchObject({ ok: false });
  expect(await revokeProDeckKey(org)).toMatchObject({ ok: false });
  expect(m.again).not.toHaveBeenCalled();
});

it("whoever is not an Admin does not reach the database", async () => {
  m.admin.mockRejectedValue(new Error("Necesitás permiso de Admin."));
  await expect(regenerateProDeckKey(org)).rejects.toThrow(/Admin/);
  await expect(revokeProDeckKey(org)).rejects.toThrow(/Admin/);
  expect(m.rpc).not.toHaveBeenCalled();
});
