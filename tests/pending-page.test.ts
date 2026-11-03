import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("@/app/auth/actions", () => ({
  requestAccess: vi.fn(),
  signOut: vi.fn(),
}));
import Pending from "../src/app/pendiente/page";

const render = async (params: Record<string, string> = {}) =>
  renderToStaticMarkup(
    await Pending({ searchParams: Promise.resolve(params) }),
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  m.access.mockResolvedValue({ state: "pending", user: { id: "u" } });
});

it("shows the handoff copy and actions with no organization field", async () => {
  vi.stubEnv("ACCESS_REQUEST_ORG_SLUG", "unidos-demo");
  const html = await render();
  expect(html).toContain("Estamos revisando tu cuenta");
  expect(html).toContain(
    "Un líder tiene que aprobarla. Te avisamos por correo.",
  );
  expect(html).toContain("Solicitar acceso");
  expect(html).toContain('href="/">Ver agenda pública</a>');
  expect(html).toContain("Cerrar sesión");
  expect(html).not.toContain("Identificador de la organización");
  expect(html).not.toContain('name="slug"');
  expect(html).not.toContain("unidos-demo");
  expect(html).not.toContain('role="alert"');
});

it.each(["", "BAD"])(
  "without a valid organization (%j) it explains and offers no request",
  async (slug) => {
    vi.stubEnv("ACCESS_REQUEST_ORG_SLUG", slug);
    const html = await render();
    expect(html).toContain(
      "No se puede solicitar acceso en este momento. Avisale a un líder.",
    );
    expect(html).not.toContain("Solicitar acceso");
    expect(html).toContain("Ver agenda pública");
    expect(html).toContain("Cerrar sesión");
  },
);

it("sends approved and anonymous sessions elsewhere", async () => {
  m.access.mockResolvedValue({ state: "approved" });
  await expect(render()).rejects.toThrow("redirect:/inicio");
  m.access.mockResolvedValue({ state: "anonymous" });
  await expect(render()).rejects.toThrow("redirect:/ingresar");
});
