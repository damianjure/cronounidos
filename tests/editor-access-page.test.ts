import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
import NewMeeting from "../src/app/(interno)/cronograma/nueva/page";

beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      rpc: vi.fn(async () => ({ data: false, error: null })),
    },
  });
});

it("shows the shared denial screen when editorContext denies creation", async () => {
  const html = renderToStaticMarkup(
    await NewMeeting({ searchParams: Promise.resolve({}) }),
  );
  expect(html).toContain("No tenés acceso a esto");
  expect(html).toContain(
    "Crear y editar reuniones es para Admin y el equipo de Programa.",
  );
  expect(html).toContain('href="/inicio">Volver a Inicio</a>');
});

it("keeps an editor permission lookup failure as a technical error", async () => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      rpc: vi.fn(async () => ({
        data: null,
        error: { message: "offline" },
      })),
    },
  });
  await expect(
    NewMeeting({ searchParams: Promise.resolve({}) }),
  ).rejects.toThrow("No se pudieron verificar los permisos.");
});
