import { beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  nav: vi.fn(),
  editor: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.nav }));
vi.mock("@/lib/editor/server", () => ({
  editorContext: m.editor,
  EditorPermissionDeniedError: class extends Error {},
}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("redirect");
  }),
}));
vi.mock("@/app/(interno)/cronograma/actions", () => ({
  createMeeting: vi.fn(),
}));
vi.mock("@/app/(interno)/cronograma/catalogos/actions", () => ({
  applyTemplateSelected: vi.fn(),
  deleteBlockType: vi.fn(),
  deleteTemplate: vi.fn(),
  renameTemplate: vi.fn(),
  replaceTemplateDefinition: vi.fn(),
  saveBlockType: vi.fn(),
  saveTemplate: vi.fn(),
  createTemplate: vi.fn(),
}));
vi.mock("@/components/logout-form", () => ({ LogoutForm: () => null }));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import More from "../src/app/mas/page";
import NotFound from "../src/app/not-found";
import Catalogos from "../src/app/(interno)/cronograma/catalogos/page";
import { NewMeetingForm } from "@/components/editor/new-meeting-form";

const text = async (el: Promise<React.ReactElement> | React.ReactElement) => {
  const { prelude } = await prerender(await el);
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
beforeEach(() => vi.resetAllMocks());

it("«Más» groups its links under short headings, «Tu cuenta» last", async () => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u", email: "qa@cronounidos.invalid" },
    client: {},
  });
  m.nav.mockResolvedValue({
    admin: false,
    special: null,
    areas: [{ teamId: "t", name: "Media", level: "viewer" }],
  });
  const member = await text(More());
  // Inicio no longer links these: a member still reaches them from «Más».
  expect(member).toContain("qa@cronounidos.invalid");
  // Solo ve / Colabora never see Personas, not even as a link in «Más».
  expect(member).not.toContain('href="/personas"');
  expect(member).toContain('href="/confirmaciones"');
  m.nav.mockResolvedValue(null);
  const html = await text(More());
  const heading = (t: string) => html.indexOf(`>${t}</h2>`);
  expect(heading("Música y pedidos")).toBeGreaterThan(-1);
  const music = heading("Música y pedidos");
  const account = heading("Tu cuenta");
  expect(account).toBeGreaterThan(music);
  for (const label of ["Biblioteca de canciones", "Pedidos"]) {
    const at = html.indexOf(label);
    expect(at).toBeGreaterThan(music);
    expect(at).toBeLessThan(account);
  }
  // Nothing is left outside a group before «Tu cuenta».
  expect(html.indexOf('aria-label="Más opciones"')).toBe(-1);
});

it("the 404 says why it can happen", () => {
  const html = renderToStaticMarkup(h(NotFound));
  expect(html).toContain("No encontramos esta página");
  for (const reason of [
    "el enlace esté mal escrito",
    "la página ya no exista",
    "Si necesitabas entrar a algo, pedí acceso a administración.",
  ])
    expect(html).toContain(reason);
  expect(html).toContain('href="/"');
});

it("Nueva reunión asks for Tipo and Plantilla before the title", () => {
  const html = renderToStaticMarkup(
    h(NewMeetingForm, {
      types: [{ id: "t", name: "Dominical" }],
      series: [],
      templates: [{ id: "p", name: "Base" }],
    } as never),
  );
  const at = (s: string) => html.indexOf(s);
  expect(at('aria-label="Tipo"')).toBeGreaterThan(-1);
  expect(at('aria-label="Tipo"')).toBeLessThan(at('aria-label="Plantilla"'));
  expect(at('aria-label="Plantilla"')).toBeLessThan(at('aria-label="Título"'));
  expect(at('aria-label="Título"')).toBeLessThan(at('aria-label="Serie"'));
});

const table = (rows: unknown[]) => {
  const c: Record<string, unknown> = {};
  for (const k of ["select", "eq", "order"]) c[k] = () => c;
  c.limit = () => Promise.resolve({ data: rows, error: null });
  c.then = (ok: (v: unknown) => unknown) =>
    Promise.resolve({ data: rows, error: null }).then(ok);
  return c;
};
it("«Eliminar tipo» lives in the ⋯ menu of each type", async () => {
  m.editor.mockResolvedValue({
    orgId: "org",
    client: {
      from: (name: string) =>
        table(
          name === "block_types"
            ? [
                {
                  id: "t1",
                  name: "Alabanza",
                  version: 2,
                  field_schema_json: [],
                },
              ]
            : [],
        ),
    },
  });
  const html = await text(Catalogos({ searchParams: Promise.resolve({}) }));
  const menu = html.match(/<details class="overflow-menu">.*?<\/details>/s);
  expect(menu).not.toBeNull();
  expect(menu![0]).toContain("Eliminar tipo");
  expect(menu![0]).toContain('aria-label="Más acciones de Alabanza"');
  expect(html.match(/Eliminar tipo/g)).toHaveLength(1);
});
