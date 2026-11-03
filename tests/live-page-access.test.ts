import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ readLive: vi.fn() }));
vi.mock("@/app/(interno)/en-vivo/[id]/actions", () => ({
  readLive: m.readLive,
}));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
}));
import LivePage from "../src/app/(interno)/en-vivo/[id]/page";

beforeEach(() => vi.resetAllMocks());

it("shows the shared denial screen for a forbidden live meeting", async () => {
  m.readLive.mockResolvedValue({
    ok: false,
    message: "No tenés permiso para operar esta reunión.",
    denied: true,
  });
  const html = renderToStaticMarkup(
    await LivePage({
      params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }),
    }),
  );
  expect(html).toContain("No tenés acceso a esto");
  expect(html).toContain("No tenés permiso para operar esta reunión.");
  expect(html).toContain('href="/inicio">Volver a Inicio</a>');
  expect(html).not.toContain("Solo reuniones publicadas");
});

it("keeps unavailable published state distinct from permission denial", async () => {
  m.readLive.mockResolvedValue({
    ok: false,
    message:
      "No se pudo sincronizar la reunión. Revisá tu conexión y permisos.",
    denied: false,
    unavailable: true,
  });
  const html = renderToStaticMarkup(
    await LivePage({
      params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }),
    }),
  );
  expect(html).toContain("Solo reuniones publicadas y usuarios autorizados.");
  expect(html).not.toContain("No tenés acceso a esto");
});

it("keeps invalid live IDs as not found rather than access denied", async () => {
  await expect(
    LivePage({ params: Promise.resolve({ id: "not-a-uuid" }) }),
  ).rejects.toThrow("404");
  expect(m.readLive).not.toHaveBeenCalled();
});
