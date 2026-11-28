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
  saveBlockTemplate: vi.fn(),
  deleteBlockTemplate: vi.fn(),
  saveMeetingType: vi.fn(),
  deleteMeetingType: vi.fn(),
  saveMeetingBase: vi.fn(),
  setMeetingBaseArchived: vi.fn(),
  renameSeries: vi.fn(),
  setSeriesArchived: vi.fn(),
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

it("«Más» groups its links under short headings, «Cuenta» last", async () => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u", email: "qa@cronounidos.invalid" },
    client: {},
  });
  m.nav.mockResolvedValue({
    admin: false,
    special: null,
    areas: [{ teamId: "t", name: "Media", level: "collaborator" }],
  });
  const member = await text(More());
  // Parte 2, pantalla 4: «Más» ya no muestra el correo.
  expect(member).not.toContain("qa@cronounidos.invalid");
  // An Integrante reaches Personas y equipos (read-only) from «Más»; Respuestas
  // is in the bottom bar, so «Más» no longer lists it.
  expect(member).toContain('href="/personas"');
  expect(member).not.toContain('href="/confirmaciones"');
  m.nav.mockResolvedValue(null);
  const html = await text(More());
  const heading = (t: string) => html.indexOf(`>${t}</h2>`);
  expect(heading("Entre equipos")).toBeGreaterThan(-1);
  const music = heading("Biblioteca");
  const account = heading("Cuenta");
  expect(account).toBeGreaterThan(music);
  for (const label of ["Recursos", "Notas y pedidos"]) {
    const at = html.indexOf(label);
    expect(at).toBeGreaterThan(-1);
    expect(at).toBeLessThan(account);
  }
  // Canciones/repertorio/contenidos son pestañas de Recursos (etapa 7): dejan
  // de ser entradas del menú.
  for (const gone of ['href="/canciones"', 'href="/contenidos"']) {
    expect(html).not.toContain(gone);
  }
  // Nothing is left outside a group before «Tu cuenta».
  expect(html.indexOf('aria-label="Más opciones"')).toBe(-1);
});

it("the 404 points to the link and to administration", () => {
  const html = renderToStaticMarkup(h(NotFound));
  expect(html).toContain("No encontramos esta página");
  for (const reason of [
    "Revisá el enlace",
    "consultá con administración si necesitás acceso.",
  ])
    expect(html).toContain(reason);
  expect(html).toContain('href="/"');
});

// V2 E13 · S6: no mute selectors, no timezone control (acta L1768).
const renderNew = (props: Record<string, unknown>) =>
  renderToStaticMarkup(h(NewMeetingForm, props as never));
it("Nueva reunión hides Tipo, Plantilla and Serie when they have nothing to choose", () => {
  const html = renderNew({ types: [], series: [], templates: [] });
  for (const label of ["Tipo", "Plantilla", "Serie"])
    expect(html).not.toContain(`aria-label="${label}"`);
  expect(html).not.toContain("Sin tipo");
  expect(html).not.toContain("Sin plantilla");
  expect(html).not.toContain("Sin serie");
  expect(html).toContain('aria-label="Título"');
});
it("Nueva reunión points to where templates are created when there are none", () => {
  const html = renderNew({ types: [], series: [], templates: [] });
  expect(html).toContain('href="/cronograma/catalogos"');
  expect(
    renderNew({
      types: [],
      series: [],
      templates: [{ id: "p", name: "Base" }],
    }),
  ).not.toContain('href="/cronograma/catalogos"');
});
it("Nueva reunión has no timezone control but still sends Buenos Aires", () => {
  const html = renderNew({
    types: [{ id: "t", name: "Dominical" }],
    series: [{ id: "s", name: "Serie" }],
    templates: [{ id: "p", name: "Base" }],
  });
  expect(html).not.toContain("Zona horaria");
  expect(html).not.toContain("Hora de Buenos Aires");
  expect(html).toMatch(
    /<input[^>]*type="hidden"[^>]*name="timezone"[^>]*value="America\/Argentina\/Buenos_Aires"|<input[^>]*name="timezone"[^>]*type="hidden"[^>]*value="America\/Argentina\/Buenos_Aires"/,
  );
  // Choices that exist are still offered; the series is typed by name (E19 T7).
  for (const label of ["Tipo", "Plantilla", "Nombre de la serie"])
    expect(html).toContain(`aria-label="${label}"`);
});

it("Nueva reunión asks for Tipo and Plantilla before the title", () => {
  const html = renderToStaticMarkup(
    h(NewMeetingForm, {
      types: [{ id: "t", name: "Dominical" }],
      series: [{ id: "s", name: "Serie" }],
      templates: [{ id: "p", name: "Base" }],
    } as never),
  );
  const at = (s: string) => html.indexOf(s);
  expect(at('aria-label="Tipo"')).toBeGreaterThan(-1);
  expect(at('aria-label="Tipo"')).toBeLessThan(at('aria-label="Plantilla"'));
  expect(at('aria-label="Plantilla"')).toBeLessThan(at('aria-label="Título"'));
  // E19 T7: the «Serie» select became a free «Nombre de la serie» input.
  expect(at('aria-label="Título"')).toBeLessThan(
    at('aria-label="Nombre de la serie"'),
  );
});

const table = (rows: unknown[]) => {
  const c: Record<string, unknown> = {};
  for (const k of ["select", "eq", "order", "is"]) c[k] = () => c;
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
  const html = await text(
    Catalogos({ searchParams: Promise.resolve({ vista: "tipos" }) }),
  );
  const menu = html.match(
    /<details class="overflow-menu" data-menu="true">.*?<\/details>/s,
  );
  expect(menu).not.toBeNull();
  expect(menu![0]).toContain("Eliminar tipo");
  expect(menu![0]).toContain('aria-label="Más acciones de Alabanza"');
  expect(html.match(/Eliminar tipo/g)).toHaveLength(1);
});

const typesAndTemplates = {
  orgId: "org",
  client: {
    from: (name: string) =>
      table(
        name === "block_types"
          ? [{ id: "t1", name: "Alabanza", version: 2, field_schema_json: [] }]
          : name === "meeting_templates"
            ? [
                {
                  id: "p1",
                  name: "Domingo",
                  definition_version: 3,
                  definition_json: {
                    blocks: [
                      { durationSeconds: 600 },
                      { durationSeconds: 3900 },
                    ],
                  },
                },
                { id: "p2", name: "Especial", definition_version: 1 },
              ]
            : [],
      ),
  },
};
const menusOf = (html: string) =>
  [
    ...html.matchAll(
      /<details class="overflow-menu" data-menu="true">.*?<\/details>/gs,
    ),
  ].map((x) => x[0]);

it("Tipos de actividad: compact rows with their field count, the version inside, delete in a ⋯ menu", async () => {
  m.editor.mockResolvedValue(typesAndTemplates);
  const html = await text(
    Catalogos({ searchParams: Promise.resolve({ vista: "tipos" }) }),
  );
  expect(html.match(/<details name="catalog-item"/g)).toHaveLength(1);
  expect(html).toContain("<strong>Alabanza</strong>");
  expect(html).toContain("0 campos");
  expect(html).toContain("Versión 2.");
  expect(html).not.toContain("Plantillas de reunión");
  const menus = menusOf(html);
  expect(menus).toHaveLength(1);
  expect(menus[0]).toContain("Eliminar tipo");
});

it("Reuniones (the default tab): one row per template with its summary, one open at a time, delete in a ⋯ menu", async () => {
  m.editor.mockResolvedValue(typesAndTemplates);
  const html = await text(Catalogos({ searchParams: Promise.resolve({}) }));
  expect(html).toContain("<h1>Ajustes de reuniones</h1>");
  expect(html.match(/<details name="catalog-item"/g)).toHaveLength(2);
  expect(html).toContain("2 actividades · 1 h 15 min");
  expect(html).toContain("Sin actividades");
  // The version moved inside the row; the pill is gone.
  expect(html).toContain("Versión 3.");
  expect(html).not.toContain("Tipos de actividad</h2>");
  // The definition cannot be overwritten silently: the notice stays.
  expect(html).toContain("Los cambios valen para reuniones nuevas");
  const menus = menusOf(html);
  expect(menus).toHaveLength(2);
  expect(menus.every((x) => x.includes("Eliminar plantilla"))).toBe(true);
  expect(html.match(/Renombrar plantilla/g)).toHaveLength(2);
  expect(
    html.match(/Actualizar plantilla para futuras reuniones/g),
  ).toHaveLength(2);
});

it("COMP-6: el menú ⋯ es un menú que cierra con Escape y al tocar fuera (data-menu)", async () => {
  const { readFileSync } = await import("node:fs");
  expect(readFileSync("src/components/overflow-menu.tsx", "utf8")).toContain(
    '<details className="overflow-menu" data-menu>',
  );
});
