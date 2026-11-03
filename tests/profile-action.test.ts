import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({ rpc: m.rpc }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
import { completeProfile } from "@/app/completar-perfil/actions";

function form(over: Record<string, string> = {}) {
  const f = new FormData();
  const data = { firstName: "Ana", lastName: "Pérez", phone: "", ...over };
  for (const [k, v] of Object.entries(data)) f.set(k, v);
  // A caller cannot choose whose profile is written.
  f.set("userId", "attacker");
  return f;
}
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({ state: "pending", user: { id: "u1" } });
  m.rpc.mockResolvedValue({ error: null });
});

it("validates before touching the database", async () => {
  const r = await completeProfile({ message: "" }, form({ firstName: " " }));
  expect(r.fieldErrors).toMatchObject({ firstName: expect.any(String) });
  expect(m.rpc).not.toHaveBeenCalled();
});
it("rejects an invalid phone with a field error", async () => {
  const r = await completeProfile({ message: "" }, form({ phone: "12" }));
  expect(r.fieldErrors).toMatchObject({ phone: expect.any(String) });
});
it("saves through the RPC with only the three fields and sends a pending account to /pendiente", async () => {
  await expect(
    completeProfile({ message: "" }, form({ phone: "+54 11 5555 0100" })),
  ).rejects.toThrow("redirect:/pendiente?perfil=1");
  expect(m.rpc).toHaveBeenCalledWith("complete_my_profile", {
    p_first: "Ana",
    p_last: "Pérez",
    p_phone: "+54 11 5555 0100",
  });
});
it("an approved account goes back to the dashboard", async () => {
  m.access.mockResolvedValue({ state: "approved", user: { id: "u1" } });
  await expect(completeProfile({ message: "" }, form())).rejects.toThrow(
    "redirect:/inicio",
  );
});
it("an anonymous visitor is sent to sign in", async () => {
  m.access.mockResolvedValue({ state: "anonymous" });
  await expect(completeProfile({ message: "" }, form())).rejects.toThrow(
    "redirect:/ingresar",
  );
  expect(m.rpc).not.toHaveBeenCalled();
});
it("a database error shows a safe message, not the raw one", async () => {
  m.rpc.mockResolvedValue({ error: { message: "secret detail" } });
  const r = await completeProfile({ message: "" }, form());
  expect(r.ok).not.toBe(true);
  expect(r.message).not.toContain("secret");
});
