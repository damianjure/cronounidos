import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({ access: vi.fn(), context: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.context }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
import More from "../src/app/mas/page";

const render = async () => renderToStaticMarkup(await More());
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u", email: "a@x" },
    client: {},
  });
});

// V2 E13 · S10: «Administración» was both the group title and its only link.
it("does not repeat «Administración» as the title of its own link", async () => {
  m.context.mockResolvedValue({
    admin: true,
    special: null,
    programLevel: null,
    areas: [],
  });
  const html = await render();
  expect(html).not.toContain(
    '<h2 class="more-group-title">Administración</h2>',
  );
  expect(html.match(/>Administración</g)).toHaveLength(1);
});
it("names the account group «Inicio» and not «Mi espacio»", async () => {
  m.context.mockResolvedValue({
    admin: false,
    special: null,
    programLevel: null,
    areas: [],
  });
  const html = await render();
  expect(html).not.toContain("Mi espacio");
});
it("una persona sin sesión va a Ingresar, no a la agenda pública (AUTH-12)", async () => {
  const { redirect } = await import("next/navigation");
  m.access.mockResolvedValue({ state: "anonymous" });
  await render().catch(() => undefined);
  expect(redirect).toHaveBeenCalledWith("/ingresar");
});
