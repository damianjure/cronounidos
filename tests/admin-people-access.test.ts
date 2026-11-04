import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
}));
import AdminPeople from "../src/app/(interno)/administracion/personas/page";
import AdminMemberCard from "../src/app/(interno)/administracion/personas/[userId]/page";

beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ data: false, error: null });
});

it("shows the shared denial screen before loading the people list", async () => {
  const html = renderToStaticMarkup(
    await AdminPeople({ searchParams: Promise.resolve({}) }),
  );
  expect(html).toContain("No tenés acceso a esto");
  expect(html).toContain("Hace falta el permiso de administración.");
  expect(html).toContain('href="/inicio">Volver a Inicio</a>');
  expect(m.rpc).toHaveBeenCalledTimes(1);
});

it("shows the shared denial screen before loading a member record", async () => {
  const html = renderToStaticMarkup(
    await AdminMemberCard({
      params: Promise.resolve({
        userId: "11111111-1111-4111-8111-111111111111",
      }),
      searchParams: Promise.resolve({}),
    }),
  );
  expect(html).toContain("No tenés acceso a esto");
  expect(html).toContain("Hace falta el permiso de administración.");
  expect(html).toContain('href="/inicio">Volver a Inicio</a>');
  expect(m.rpc).toHaveBeenCalledTimes(1);
});
