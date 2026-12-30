import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  songs: vi.fn(),
  reads: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/components/songs/songs-library", async () => {
  const React = await import("react");
  return {
    loadSongPermissions: m.songs,
    readsSongLibrary: m.reads,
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
  m.songs.mockResolvedValue([]);
  m.reads.mockReturnValue(true);
});

it("Canciones asks for its permissions along with the one of the page", async () => {
  let answer = (_: { data: boolean; error: null }) => {};
  m.rpc.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  const page = render();
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(m.rpc).toHaveBeenCalledWith("can_edit_meetings", { p_org: "org" });
  expect(m.songs).toHaveBeenCalledTimes(1);
  answer({ data: true, error: null });
  expect(await page).toContain("tab-canciones");
});

it("the other tabs do not ask for the permissions of Canciones", async () => {
  await render({ tab: "materiales" });
  await render({ tab: "contenidos" });
  expect(m.songs).not.toHaveBeenCalled();
});

it("un Integrante sin biblioteca de canciones entra directo a Materiales, sin pestañas", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  m.reads.mockReturnValue(false);
  const queries: Record<string, string>[] = [{}, { tab: "materiales" }];
  for (const query of queries) {
    const html = await render(query);
    expect(html).toContain("tab-materiales");
    expect(html).not.toContain("tab-canciones");
    expect(html).not.toContain(">Canciones<");
  }
  // A failed read is not a refusal: Canciones stays and says what happened.
  m.songs.mockRejectedValue(new Error("boom"));
  expect(await render()).toContain("tab-canciones");
});

it("una sola pantalla con las tres pestañas para quien coordina", async () => {
  const html = await render();
  expect(html).toContain("<h1>Recursos</h1>");
  expect(html).toContain(">Canciones<");
  expect(html).toContain(">Materiales<");
  expect(html).toContain(">Contenidos<");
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
  expect(html).not.toContain(">Contenidos<");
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
