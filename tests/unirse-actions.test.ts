import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  set: vi.fn(),
  rpc: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error(`REDIRECT:${to}`);
  }),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ set: m.set, get: () => undefined }),
}));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
vi.mock("@/lib/auth", () => ({
  accessContext: async () => ({ state: "pending", user: { id: "u1" } }),
}));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({ rpc: m.rpc }),
}));
import { dismissLink, joinTeam, rememberLink } from "@/app/unirse/actions";

const token = "c".repeat(64);
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
beforeEach(() => vi.clearAllMocks());

it("keeping the link for sign-in consumes nothing and goes to sign-in or sign-up", async () => {
  await expect(rememberLink(form({ token }))).rejects.toThrow(
    "REDIRECT:/ingresar",
  );
  await expect(rememberLink(form({ token, to: "registro" }))).rejects.toThrow(
    "REDIRECT:/registro",
  );
  await expect(rememberLink(form({ token, to: "conoce" }))).rejects.toThrow(
    "REDIRECT:/conoce?invitacion",
  );
  expect(m.set).toHaveBeenCalledWith(
    "unirse",
    token,
    expect.objectContaining({ httpOnly: true, maxAge: 3600 }),
  );
  expect(m.set).toHaveBeenCalledWith(
    "unirse-confirmado",
    "",
    expect.objectContaining({ maxAge: 0 }),
  );
  expect(m.rpc).not.toHaveBeenCalled();
});
it("a malformed token is never kept nor redeemed", async () => {
  await expect(rememberLink(form({ token: "x" }))).rejects.toThrow(
    "REDIRECT:/unirse",
  );
  await expect(joinTeam(form({ token: "x" }))).rejects.toThrow(
    "REDIRECT:/unirse",
  );
  expect(m.set).not.toHaveBeenCalled();
  expect(m.rpc).not.toHaveBeenCalled();
});
it("confirming redeems once and clears the kept link", async () => {
  m.rpc.mockResolvedValue({ data: { joined: true }, error: null });
  await expect(joinTeam(form({ token }))).rejects.toThrow("REDIRECT:/inicio");
  expect(m.rpc).toHaveBeenCalledWith("redeem_member_link", { p_token: token });
  expect(m.set).toHaveBeenCalledWith(
    "unirse",
    "",
    expect.objectContaining({ maxAge: 0 }),
  );
});
it("a refused link comes back with the reason and keeps the link", async () => {
  m.rpc.mockResolvedValue({
    data: { joined: false, reason: "used" },
    error: null,
  });
  await expect(joinTeam(form({ token }))).rejects.toThrow(
    `REDIRECT:/unirse?t=${token}&r=used`,
  );
  m.rpc.mockResolvedValue({ data: null, error: { message: "x" } });
  await expect(joinTeam(form({ token }))).rejects.toThrow("&r=error");
  expect(m.set).not.toHaveBeenCalled();
});
it("without a name in the profile it keeps the link and sends the person to complete their data", async () => {
  m.rpc.mockResolvedValue({
    data: { joined: false, reason: "needs_name" },
    error: null,
  });
  await expect(joinTeam(form({ token }))).rejects.toThrow(
    "REDIRECT:/completar-perfil",
  );
  expect(m.set).toHaveBeenCalledWith(
    "unirse",
    token,
    expect.objectContaining({ httpOnly: true, maxAge: 3600 }),
  );
  expect(m.set).toHaveBeenCalledWith(
    "unirse-confirmado",
    `u1:${token}`,
    expect.objectContaining({ httpOnly: true, maxAge: 3600 }),
  );
  expect(m.rpc).toHaveBeenCalledTimes(1);
});
it("«Ahora no» clears the kept link without redeeming", async () => {
  await expect(dismissLink()).rejects.toThrow("REDIRECT:/inicio");
  expect(m.set).toHaveBeenCalledWith(
    "unirse",
    "",
    expect.objectContaining({ maxAge: 0 }),
  );
  expect(m.set).toHaveBeenCalledWith(
    "unirse-confirmado",
    "",
    expect.objectContaining({ maxAge: 0 }),
  );
  expect(m.rpc).not.toHaveBeenCalled();
});
