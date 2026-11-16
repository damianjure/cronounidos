import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn(), notFound: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    m.notFound();
    throw new Error("NOT_FOUND");
  },
}));
import { requireAdminPage } from "@/lib/admin-page";

const approved = (rpc: () => unknown) => ({
  state: "approved",
  orgId: "org",
  client: { rpc },
});
beforeEach(() => vi.clearAllMocks());
it("ADM-7: sin aprobar no muestra nada; con permiso devuelve el acceso", async () => {
  m.access.mockResolvedValue({ state: "pending" });
  expect(await requireAdminPage()).toBeNull();
  const ok = approved(() => Promise.resolve({ data: true, error: null }));
  m.access.mockResolvedValue(ok);
  expect(await requireAdminPage()).toBe(ok);
});
it("ADM-7: sin permiso es 404 y un fallo al verificar no se confunde con «sin permiso»", async () => {
  m.access.mockResolvedValue(
    approved(() => Promise.resolve({ data: false, error: null })),
  );
  await expect(requireAdminPage()).rejects.toThrow("NOT_FOUND");
  m.access.mockResolvedValue(
    approved(() => Promise.resolve({ data: null, error: { message: "x" } })),
  );
  await expect(requireAdminPage()).rejects.toThrow(
    "No se pudieron verificar los permisos.",
  );
  expect(m.notFound).toHaveBeenCalledTimes(1);
});
