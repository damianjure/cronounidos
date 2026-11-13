import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
import { createOwnPerson } from "../src/app/(interno)/disponibilidad/actions";

const go = () => createOwnPerson().catch((e: Error) => e.message);
beforeEach(() => {
  vi.clearAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    client: { rpc: m.rpc },
  });
});
it("links through ensure_my_person and confirms", async () => {
  m.rpc.mockResolvedValue({
    data: { linked: true, reason: "created" },
    error: null,
  });
  expect(await go()).toBe("redirect:/disponibilidad?ok=vinculado");
  expect(m.rpc).toHaveBeenCalledWith("ensure_my_person");
});
it.each([
  "ambiguous",
  "suggestion",
  "not_approved",
  "no_profile",
  "needs_name",
])("explains the %s refusal", async (reason) => {
  m.rpc.mockResolvedValue({ data: { linked: false, reason }, error: null });
  expect(await go()).toBe(`redirect:/disponibilidad?error=crear_${reason}`);
});
it("falls back to a generic error on a database failure or an unknown shape", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
  expect(await go()).toBe("redirect:/disponibilidad?error=crear");
  m.rpc.mockResolvedValue({
    data: { linked: false, reason: "x" },
    error: null,
  });
  expect(await go()).toBe("redirect:/disponibilidad?error=crear");
});
