import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { prerender } from "react-dom/static";
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  editor: vi.fn(),
  nav: vi.fn(),
  templates: vi.fn(),
}));
vi.mock("@/lib/editor/server", () => ({
  editorContext: m.editor,
  managesTemplates: m.templates,
  loadCatalog: async () => ({ roles: [] }),
  EditorPermissionDeniedError: class extends Error {},
}));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.nav }));
vi.mock("@/app/(interno)/cronograma/actions", () => ({
  createMeeting: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({
  accessContext: vi.fn(),
  requireAccess: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
// The sheets only draw their content once opened: draw it all to read it.
vi.mock("@/components/directory/person-sheet-rows", async () => {
  const React = await import("react");
  return {
    PersonSheetRows: ({
      rows,
    }: {
      rows: {
        id: string;
        label: string;
        detail?: string;
        content?: React.ReactNode;
      }[];
    }) =>
      rows.map((r) =>
        React.createElement(
          "div",
          { key: r.id },
          `[${r.label}|${r.detail ?? ""}|${r.content ? "abre" : "fija"}]`,
          r.content,
        ),
      ),
  };
});
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: React.ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import Catalogos from "../src/app/(interno)/cronograma/catalogos/page";
import NuevaPlantilla from "../src/app/(interno)/cronograma/catalogos/plantilla-nueva/page";
import { saveTemplate } from "../src/app/(interno)/cronograma/catalogos/actions";
import { NewMeetingForm } from "@/components/editor/new-meeting-form";

const SOUND = "60000000-0000-4000-8000-000000000001";
const MUSIC = "60000000-0000-4000-8000-000000000002";
const tables: Record<string, unknown[]> = {
  meeting_types: [{ id: "t1", name: "Culto" }],
  meeting_bases: [
    {
      id: "b1",
      name: "Jueves",
      team_id: null,
      weekdays: [4],
      start_local_time: "20:00:00",
      archived_at: null,
    },
    {
      id: "b2",
      name: "Ensayo sonido",
      team_id: SOUND,
      weekdays: [6],
      start_local_time: "10:00:00",
      archived_at: null,
    },
  ],
  teams: [
    { id: SOUND, name: "Sonido" },
    { id: MUSIC, name: "Música" },
  ],
  block_types: [
    { id: "k1", name: "Anuncios", version: 1, field_schema_json: [] },
  ],
};
const table = (rows: unknown[]) => {
  const c: Record<string, unknown> = {};
  for (const k of ["select", "eq", "order", "is"]) c[k] = () => c;
  c.limit = () => Promise.resolve({ data: rows, error: null });
  c.then = (ok: (v: unknown) => unknown) =>
    Promise.resolve({ data: rows, error: null }).then(ok);
  return c;
};
const failed = () => {
  const c = table([]);
  const result = { data: null, error: { message: "x" } };
  c.limit = () => Promise.resolve(result);
  c.then = (ok: (v: unknown) => unknown) => Promise.resolve(result).then(ok);
  return c;
};
const render = async (params: Record<string, string> = {}) => {
  const { prelude } = await prerender(
    await Catalogos({ searchParams: Promise.resolve(params) }),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
const as = (nav: Record<string, unknown>) =>
  m.nav.mockResolvedValue({
    admin: false,
    programLevel: null,
    areas: [],
    ...nav,
  });

beforeEach(() => {
  vi.resetAllMocks();
  m.editor.mockResolvedValue({
    orgId: "org",
    user: { id: "u" },
    client: {
      from: (name: string) => table(tables[name] ?? []),
      rpc: async () => ({ data: null, error: null }),
    },
  });
  as({ admin: true });
});

it("goes back with a chip and no longer manages series here", async () => {
  const html = await render();
  expect(html).toMatch(/class="back-link"[^>]*href="\/cronograma"/);
  expect(html).not.toContain("Volver al cronograma");
  expect(html).not.toContain("Series</h2>");
  expect(html.match(/Cómo funciona/g)).toHaveLength(1);
});

it("lists each item as a row that opens its actions", async () => {
  const html = await render();
  expect(html).toContain("[Culto||abre]");
  expect(html).toContain("[Jueves|Jue · 20:00 · General|abre]");
  expect(html).toContain("[+ Nuevo tipo||abre]");
});

it("lets Admin edit a habitual meeting without changing its scope", async () => {
  const html = await render();
  expect(html).toMatch(/name="id" value="b1"/);
  expect(html).toMatch(/name="name"[^>]*value="Jueves"/);
  expect(html).toContain("Guardar cambios");
});

it("keeps the stored defaults when their options cannot be read", async () => {
  expect(await render()).toContain('name="defaults"');
  for (const broken of ["meeting_types", "teams"]) {
    m.editor.mockResolvedValue({
      orgId: "org",
      user: { id: "u" },
      client: {
        from: (name: string) =>
          name === broken ? failed() : table(tables[name] ?? []),
        rpc: async () => ({ data: null, error: null }),
      },
    });
    const html = await render();
    expect(html).toContain("Guardar cambios");
    expect(html).not.toContain('name="defaults"');
  }
});

it("shows no usual meeting form when the templates cannot be read", async () => {
  m.editor.mockResolvedValue({
    orgId: "org",
    user: { id: "u" },
    client: {
      from: (name: string) =>
        name === "meeting_templates" ? failed() : table(tables[name] ?? []),
      rpc: async () => ({ data: null, error: null }),
    },
  });
  await expect(render()).rejects.toThrow("No se pudieron consultar");
});

it("offers a team Responsable only their own team", async () => {
  as({ areas: [{ teamId: SOUND, name: "Sonido", level: "responsible" }] });
  const html = await render();
  expect(html).toContain("[Jueves|Jue · 20:00 · General|fija]");
  expect(html).toContain("[Ensayo sonido|Sáb · 10:00 · Solo Sonido|abre]");
  expect(html).toContain("Solo Sonido</option>");
  expect(html).not.toContain("Solo Música</option>");
  expect(html).not.toContain("General (todo el programa)");
});

it("shows the templates only to Admin and the Coordinador", async () => {
  for (const nav of [{ admin: true }, { programLevel: "responsible" }]) {
    as(nav);
    const html = await render();
    expect(html).toContain("Plantillas de reunión</h2>");
    expect(html).toContain("<dt>Plantillas</dt>");
  }
  // An Integrante de Coordinación edits meetings, not the templates.
  as({ programLevel: "collaborator" });
  const html = await render();
  expect(html).toContain("Tipos de reunión</h2>");
  expect(html).toContain("Cómo funciona");
  expect(html).not.toContain("Plantillas de reunión");
  expect(html).not.toContain("Plantilla en blanco");
  expect(html).not.toContain("<dt>Plantillas</dt>");
  expect(html).not.toContain("Aplicar a existentes");
});

it("«Nueva plantilla» does not open by its address to who may not keep them", async () => {
  const open = () => NuevaPlantilla({ searchParams: Promise.resolve({}) });
  m.templates.mockResolvedValue(false);
  await expect(open()).rejects.toThrow("NOT_FOUND");
  m.templates.mockResolvedValue(true);
  await expect(open()).resolves.toBeTruthy();
});

it("offers no habitual actions to whoever may not use them", async () => {
  as({});
  const html = await render();
  expect(html).toContain("[Jueves|Jue · 20:00 · General|fija]");
  expect(html).not.toContain("Nueva reunión habitual");
});

it("says what habitual meetings are for only while there are none", async () => {
  const text =
    "Guardá título, día, hora y equipos de una reunión que se repite, para no cargarlos cada vez.";
  expect(await render()).not.toContain(text);
  const without = (nav: Record<string, unknown>) => {
    m.editor.mockResolvedValue({
      orgId: "org",
      user: { id: "u" },
      client: {
        from: (name: string) =>
          table(name === "meeting_bases" ? [] : (tables[name] ?? [])),
        rpc: async () => ({ data: null, error: null }),
      },
    });
    as(nav);
    return render();
  };
  const html = await without({ admin: true });
  expect(html).toContain(text);
  // What it promises is what the form saves.
  for (const field of ["meetingTitle", "weekday", "start", "Equipos"])
    expect(html).toContain(field);
  // Whoever cannot create one is not told to.
  expect(await without({})).not.toContain("Reuniones habituales</h2>");
});

it("hides «0 campos» and empty block templates", async () => {
  const html = await render({ vista: "tipos" });
  expect(html).toContain("[Anuncios||abre]");
  expect(html).not.toContain("0 campos");
  expect(html).not.toContain("Plantillas de bloque</h2>");
});

it("saving a template returns to the editor it came from", async () => {
  const meetingId = "70000000-0000-4000-8000-000000000001";
  const form = new FormData();
  form.set("meetingId", meetingId);
  form.set("version", "1");
  form.set("name", "Plantilla ficticia");
  m.editor.mockResolvedValue({
    orgId: "org",
    client: { rpc: async () => ({ data: null, error: { message: "x" } }) },
  });
  await expect(saveTemplate(form)).rejects.toThrow(
    `REDIRECT /cronograma/${meetingId}?guardada=error`,
  );
});

it("does not send to catalogs that cannot create a template", () => {
  const html = renderToStaticMarkup(
    h(NewMeetingForm, {
      types: [],
      series: [],
      templates: [],
      // With a habitual meeting, so the only catalog link left would be for templates.
      bases: [
        { id: "b", name: "Culto", weekdays: [0], startLocalTime: "10:00" },
      ],
    } as never),
  );
  expect(html).toContain("Todavía no hay plantillas.");
  expect(html).not.toContain("/cronograma/catalogos");
});

it("keeps series archiving and its specific errors in Contenidos", () => {
  const view = readFileSync(
    "src/components/contenidos/contenidos-view.tsx",
    "utf8",
  );
  const actions = readFileSync(
    "src/app/(interno)/cronograma/contenidos/actions.ts",
    "utf8",
  );
  expect(view).toContain("setSeriesArchived");
  expect(actions).toContain("export async function setSeriesArchived");
  expect(actions).toContain("Ya existe otra serie con ese nombre.");
  expect(actions).toContain(
    "Para cambiar esta serie completa, contactá a Admin.",
  );
});
