import { beforeEach, expect, it, vi } from "vitest";
const rpc = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/account-provisioning", () => ({ provisionAccount: vi.fn() }));
vi.mock("@/lib/directory-invitation", () => ({
  sendDirectoryInvitation: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "org",
    client: { rpc },
  }),
}));
import { approveDirectoryRequest } from "@/app/(interno)/administracion/inline-actions";
const form = () => {
  const f = new FormData();
  f.set("requestId", "00000000-0000-4000-8000-000000000001");
  return f;
};
beforeEach(() => rpc.mockReset());
it("approves through approve_directory_access and reports success", async () => {
  rpc.mockResolvedValue({ error: null });
  const r = await approveDirectoryRequest({ message: "" }, form());
  expect(r.ok).toBe(true);
  expect(rpc).toHaveBeenCalledWith("approve_directory_access", {
    p_org: "org",
    p_request: "00000000-0000-4000-8000-000000000001",
  });
});
it("tells the Admin to choose the new access when the request is an old editor or planner", async () => {
  rpc.mockResolvedValue({
    error: { message: "Legacy request: choose the new access" },
  });
  const r = await approveDirectoryRequest({ message: "" }, form());
  expect(r.ok).toBeUndefined();
  expect(r.message).toBe("Solicitud antigua: elegí el acceso nuevo.");
});
it("tells the Admin when the account already has access", async () => {
  rpc.mockResolvedValue({ error: { message: "Access already defined" } });
  const r = await approveDirectoryRequest({ message: "" }, form());
  expect(r.message).toMatch(/ya tiene accesos/);
});
it("keeps the generic message for other failures", async () => {
  rpc.mockResolvedValue({ error: { message: "Identity already linked" } });
  const r = await approveDirectoryRequest({ message: "" }, form());
  expect(r.message).toMatch(/No se aprobó el acceso/);
});
