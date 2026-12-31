// S7 (26/12/2026): without a session, a link that no longer works says so
// before anybody creates an account.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock("@/lib/auth", () => ({
  accessContext: async () => ({ state: "anonymous" }),
}));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({ rpc: m.rpc }),
}));
vi.mock("@/app/unirse/actions", () => ({
  dismissLink: vi.fn(),
  joinAsPerson: vi.fn(),
  joinTeam: vi.fn(),
  rememberLink: vi.fn(),
}));
import Join from "@/app/unirse/page";

const token = "c".repeat(64);
const page = async () =>
  renderToStaticMarkup(
    await Join({ searchParams: Promise.resolve({ t: token }) }),
  );
beforeEach(() => {
  m.rpc.mockReset();
});

it("shows a used link as used, with only the way to the public agenda", async () => {
  m.rpc.mockResolvedValue({ data: "accepted", error: null });
  const html = await page();
  expect(m.rpc).toHaveBeenCalledWith("member_link_state", { p_token: token });
  expect(html).toContain("<h1>Unirme a un equipo</h1>");
  expect(html).toContain(
    "Este enlace ya se usó. Pedí uno nuevo a quien te invitó.",
  );
  expect(html).toContain("Ir a Inicio");
  expect(html).not.toContain("Crear cuenta");
});

it.each([
  ["expired", "Este enlace venció."],
  ["invalid", "Este enlace no es válido."],
  ["unusable", "No pudimos unirte con este enlace."],
])("says why a %s link cannot be used", async (state, message) => {
  m.rpc.mockResolvedValue({ data: state, error: null });
  const html = await page();
  expect(html).toContain(message);
  expect(html).not.toContain("Ingresar");
});

it.each([
  ["a usable link", { data: "pending", error: null }],
  ["a failed read", { data: null, error: { message: "timeout" } }],
])("keeps today's screen for %s", async (_name, read) => {
  m.rpc.mockResolvedValue(read);
  const html = await page();
  expect(html).toContain("Te invitaron a unirte a un equipo");
  expect(html).toContain("Crear cuenta");
  expect(html).toContain("Conocé Crono US");
});
