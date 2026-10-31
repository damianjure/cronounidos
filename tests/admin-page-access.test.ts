import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
import Admin from "../src/app/(interno)/administracion/page";

beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ data: false, error: null });
});

it("shows the shared denial screen before loading administration data", async () => {
  const html = renderToStaticMarkup(
    await Admin({ searchParams: Promise.resolve({}) }),
  );
  expect(html).toContain("No tenés acceso a esto");
  expect(html).toContain("Hace falta el permiso de administración.");
  expect(html).toContain('href="/inicio">Volver a Inicio</a>');
  expect(m.rpc).toHaveBeenCalledTimes(1);
});
