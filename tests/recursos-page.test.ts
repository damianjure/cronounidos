import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/components/songs/songs-library", async () => {
  const React = await import("react");
  return {
    SongsLibrary: () => React.createElement("p", null, "tab-canciones"),
  };
});
vi.mock("@/components/material/materials-library", async () => {
  const React = await import("react");
  return {
    MaterialsLibrary: () => React.createElement("p", null, "tab-materiales"),
  };
});
vi.mock("@/components/contenidos/contenidos-view", async () => {
  const React = await import("react");
  return {
    ContenidosView: () => React.createElement("p", null, "tab-contenidos"),
  };
});
import Recursos from "../src/app/(interno)/recursos/page";

const render = async (query: Record<string, string> = {}) =>
  renderToStaticMarkup(
    await Recursos({ searchParams: Promise.resolve(query) }),
  );
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ data: true, error: null });
});

it("una sola pantalla con las tres pestañas para quien coordina", async () => {
  const html = await render();
  expect(html).toContain("<h1>Recursos</h1>");
  expect(html).toContain(">Canciones<");
  expect(html).toContain(">Materiales<");
  expect(html).toContain(">Contenidos reutilizables<");
  // Sin pestaña elegida abre Canciones.
  expect(html).toContain("tab-canciones");
});

it("`?tab=` abre la pestaña pedida sin duplicar pantallas", async () => {
  expect(await render({ tab: "materiales" })).toContain("tab-materiales");
  const contenidos = await render({ tab: "contenidos" });
  expect(contenidos).toContain("tab-contenidos");
  expect(contenidos).not.toContain("tab-canciones");
});

it("quien no coordina no ve Contenidos reutilizables ni puede abrirlo por dirección", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  const html = await render({ tab: "contenidos" });
  expect(html).not.toContain("Contenidos reutilizables");
  expect(html).not.toContain("tab-contenidos");
  expect(html).toContain("tab-canciones");
});

it("si el permiso no se puede leer, se cierra: solo las pestañas de siempre", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
  const html = await render({ tab: "contenidos" });
  expect(html).not.toContain("tab-contenidos");
  expect(html).toContain("tab-canciones");
});

it("sin sesión aprobada no dibuja nada", async () => {
  m.access.mockResolvedValue({ state: "anonymous" });
  expect(await render()).toBe("");
});
