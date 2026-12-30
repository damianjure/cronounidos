import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
import {
  approveDirectoryRequest,
  cancelDirectoryInvitation,
} from "../src/app/(interno)/administracion/inline-actions";
const ID = "11111111-1111-4111-8111-111111111111";
function form() {
  const f = new FormData();
  f.set("requestId", ID);
  return f;
}
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
});
it("pide volver a ingresar si el acceso no está aprobado, sin llamar a la RPC", async () => {
  m.access.mockResolvedValue({ state: "pending" });
  expect(await cancelDirectoryInvitation({ message: "" }, form())).toEqual({
    message: "Tu sesión venció. Ingresá de nuevo.",
  });
  expect(m.rpc).not.toHaveBeenCalled();
});
it("una RPC que lanza se informa como fallo recuperable (cancelar)", async () => {
  m.rpc.mockRejectedValue(new Error("boom"));
  expect(await cancelDirectoryInvitation({ message: "" }, form())).toEqual({
    message: "No se pudo completar. La invitación ya cambió de estado.",
  });
  expect(m.revalidate).not.toHaveBeenCalled();
});
it("una RPC que lanza se informa como fallo recuperable (aprobar)", async () => {
  m.rpc.mockRejectedValue(new Error("boom"));
  expect(await approveDirectoryRequest({ message: "" }, form())).toEqual({
    message: expect.stringContaining("No se aprobó el acceso"),
  });
});
