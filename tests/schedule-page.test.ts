import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rows: vi.fn(),
  rpc: vi.fn(),
  live: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/rehearsal-meeting", () => ({
  loadMyResponsibleTeams: async () => [],
}));
vi.mock("@/app/(interno)/cronograma/actions", () => ({
  cancelMeeting: vi.fn(),
  readMeetingState: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
import Schedule from "../src/app/(interno)/cronograma/page";
import { cssValue } from "./helpers/css-rules";

type Row = {
  id: string;
  title: string;
  date: string;
  status: string;
  version: number;
  draft_revision_id: string | null;
  published_revision_id: string | null;
};
const row = (over: Partial<Row> = {}): Row => ({
  id: "11111111-1111-4111-8111-111111111111",
  title: "Reunión general",
  date: "2026-11-08",
  status: "draft",
  version: 1,
  draft_revision_id: "d",
  published_revision_id: null,
  ...over,
});

function setup(canEdit: boolean, rows: Row[], noteTeams: unknown[] = []) {
  m.rows.mockResolvedValue({ data: rows, error: null });
  m.rpc.mockImplementation((name: string) =>
    Promise.resolve({
      data: name === "can_edit_meetings" ? canEdit : noteTeams,
      error: null,
    }),
  );
}
async function render(params: Record<string, string> = {}) {
  return renderToStaticMarkup(
    await Schedule({ searchParams: Promise.resolve(params) }),
  );
}
const menus = (html: string) =>
  [...html.matchAll(/<details class="overflow-menu"[\s\S]*?<\/details>/g)].map(
    (match) => match[0],
  );

beforeEach(() => {
  vi.resetAllMocks();
  m.live.mockResolvedValue({ data: [], error: null });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      rpc: m.rpc,
      from: (table: string) => {
        // Which listed meetings already started live (a row in the live state).
        if (table === "meeting_live_state")
          return { select: () => ({ in: m.live }) };
        const chain: Record<string, unknown> = {};
        for (const method of [
          "select",
          "eq",
          "or",
          "gte",
          "in",
          "ilike",
          "order",
          "is",
          "not",
          "limit",
        ])
          chain[method] = () => chain;
        // The rehearsals read of «Mis reuniones» is awaited as it stands.
        if (table === "meetings")
          chain.then = (resolve: (v: unknown) => unknown) =>
            Promise.resolve({ data: [], error: null }).then(resolve);
        chain.range = m.rows;
        return chain;
      },
    },
  });
});

it("editor: «+ Crear» va en el encabezado; Ajustes y Contenidos quedan en el «⋯»", async () => {
  setup(true, [row()]);
  const html = await render();
  const [bar] = menus(html);
  expect(html).toContain('href="/cronograma/nueva"');
  expect(html.indexOf('href="/cronograma/nueva"')).toBeLessThan(
    html.indexOf(bar),
  );
  expect(bar).toContain("Ajustes de reuniones");
  expect(bar).toContain('href="/cronograma/catalogos"');
  expect(bar).toContain("Contenidos");
  expect(bar).toContain('href="/recursos?tab=contenidos"');
  // DECISIONS 10/12/2026: one «Reuniones» with «Calendario / Lista» on top.
  expect(html).toContain("<h1>Reuniones</h1>");
  expect(html).toMatch(
    /aria-label="Vista de reuniones"><a href="\/calendario">Calendario<\/a><a aria-current="page" href="\/cronograma">Lista</,
  );
  // Fuera del menú no queda ningún enlace suelto a Contenidos ni a Ajustes.
  expect(html.replace(bar, "")).not.toContain("Contenidos");
  expect(html.replace(bar, "")).not.toContain("Ajustes de reuniones");
});

it("quien no edita no ve los accesos de edición", async () => {
  setup(false, [row({ status: "published", published_revision_id: "p" })]);
  const html = await render();
  expect(html).not.toContain("Nueva reunión");
  expect(html).not.toContain("Tipos y plantillas");
  expect(html).not.toContain("Abrir editor");
  expect(html).not.toContain("Cancelar reunión");
  expect(html).not.toContain("Ver cronograma");
  expect(menus(html)[0]).toContain(
    'href="/en-vivo/11111111-1111-4111-8111-111111111111"',
  );
});

it("sin acciones propias la fila no dibuja un «⋯»: se abre tocando el nombre", async () => {
  setup(false, [row()]);
  const html = await render();
  expect(menus(html)).toHaveLength(0);
  expect(html).toContain(
    'href="/cronograma/11111111-1111-4111-8111-111111111111/ver"',
  );
});

it("«Próximas» solo ofrece los estados que puede listar y la paginación aparece si hace falta", async () => {
  setup(true, [row()]);
  const html = await render({ status: "finished" });
  expect(html).not.toContain('value="finished"');
  expect(html).not.toContain('value="cancelled"');
  expect(html).not.toContain("Filtros · 1");
  expect(html).not.toContain("Página 1");
  expect(await render({ view: "history" })).toContain('value="finished"');
});

it("fila de editor: fecha, nombre, pastilla de estado y «Abrir editor» y cancelar dentro del «⋯»", async () => {
  setup(true, [row()]);
  const html = await render();
  const [, rowMenu] = menus(html);
  expect(html).toContain('<time dateTime="2026-11-08">');
  expect(html).toMatch(
    /<span class="pill[^"]*" data-state="draft"[^>]*>Borrador<\/span>/,
  );
  // DECISIONS 10/12/2026: «La lista distingue el estado del programa de la
  // cobertura del equipo.» The state is named as the program's, in text.
  expect(html).toMatch(/Programa: <span class="pill[^"]*" data-state="draft"/);
  expect(html).not.toContain("Solo la ven quienes la editan.");
  expect(rowMenu).toContain("Abrir editor");
  expect(rowMenu).toContain("Cancelar reunión");
  expect(html).not.toContain("Ver cronograma");
  expect(html.replace(rowMenu, "")).not.toContain("Cancelar reunión");
});

it("la fila conserva el acceso al vivo y a lo publicado sin cambiar permisos", async () => {
  setup(true, [row({ status: "published", published_revision_id: "p" })]);
  const html = await render();
  const [, rowMenu] = menus(html);
  expect(rowMenu).toContain(
    'href="/en-vivo/11111111-1111-4111-8111-111111111111"',
  );
  expect(rowMenu).toContain("Modo en vivo");
  expect(html).toContain("Publicada");
  expect(html).toContain("Abrir editor");
});

it("reuniones canceladas o finalizadas no se editan ni se vuelven a cancelar", async () => {
  setup(true, [
    row({ status: "cancelled", id: "22222222-2222-4222-8222-222222222222" }),
    row({
      status: "finished",
      id: "33333333-3333-4333-8333-333333333333",
      published_revision_id: "p",
    }),
  ]);
  const html = await render({ view: "history" });
  expect(html).not.toContain("Abrir editor");
  expect(html).not.toContain("Cancelar reunión");
  expect(html).toContain("Cancelada");
  expect(html).toContain("Finalizada");
  expect(html).toContain("Ver ejecución");
});

it("sin resultados con filtros: mensaje corto y «Limpiar filtros»", async () => {
  setup(true, []);
  const html = await render({ q: "zzz" });
  expect(html).toContain("No hay reuniones con esos filtros");
  expect(html).toContain("Limpiar filtros");
});

const form = (html: string) =>
  html.match(/<form class="schedule-filters"[\s\S]*?<\/form>/)?.[0] ?? "";

it("filtros compactos: la búsqueda va primero y el estado queda detrás de «Filtros»", async () => {
  setup(true, [row()]);
  const f = form(await render());
  expect(f).toMatch(/<span class="visually-hidden">Buscar reunión<\/span>/);
  expect(f).toContain('placeholder="Buscar reunión…"');
  const details =
    f.match(
      /<details class="schedule-more-filters"[^>]*>[\s\S]*?<\/details>/,
    )?.[0] ?? "";
  expect(details).toContain("<summary");
  expect(details).toContain("Filtros</summary>");
  expect(details).toContain('name="status"');
  expect(details).not.toMatch(/<details[^>]*\sopen/);
  expect(f.indexOf('name="q"')).toBeLessThan(
    f.indexOf("schedule-more-filters"),
  );
  expect(f).not.toContain(">Buscar</button>");
  expect(details).toContain(">Ver reuniones</button>");
});
it("con un estado elegido, «Filtros» lo indica sin abrir la hoja", async () => {
  setup(true, [row()]);
  const f = form(await render({ status: "draft" }));
  expect(f).not.toMatch(/<details class="schedule-more-filters"[^>]*\sopen/);
  expect(f).toContain("Filtros · 1");
});
it("el resumen de «Filtros» es un objetivo táctil de 44 px", () => {
  expect(cssValue(".schedule-more-filters > summary", "min-height")).toBe(
    "44px",
  );
});

it("does not offer «Cancelar reunión» once the meeting started live (the database freezes it)", async () => {
  const live = row({ status: "published", published_revision_id: "p" });
  setup(true, [live]);
  m.live.mockResolvedValue({ data: [{ meeting_id: live.id }], error: null });
  const html = await render();
  expect(html).not.toContain("Cancelar reunión");
  expect(html).toContain("Modo en vivo");
});
it("still offers «Cancelar reunión» for a published meeting that has not started", async () => {
  setup(true, [row({ status: "published", published_revision_id: "p" })]);
  expect(await render()).toContain("Cancelar reunión");
});
it("keeps «Abrir editor» for a meeting that started live", async () => {
  const live = row({ status: "published", published_revision_id: "p" });
  setup(true, [live]);
  m.live.mockResolvedValue({ data: [{ meeting_id: live.id }], error: null });
  expect(await render()).toContain("Abrir editor");
});

it("la fila pone la cobertura del equipo bajo «Equipo», aparte del programa", () => {
  const page = readFileSync("src/app/(interno)/cronograma/page.tsx", "utf8");
  expect(page).toMatch(
    /<span className="muted">Equipo: <\/span>\s*<CronogramaFaces/,
  );
});

it("«Cobertura del mes» bajo el selector, solo con lo que el rol puede abrir", async () => {
  setup(true, [row()]);
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation((name: string, args?: { p_permission?: string }) =>
    name === "can_view_coverage" ||
    (name === "has_permission" && args?.p_permission === "read_agenda")
      ? Promise.resolve({ data: true, error: null })
      : base(name),
  );
  const html = await render();
  expect(html).toContain('aria-label="Cobertura del mes"');
  expect(html).toMatch(/href="\/cobertura\?month=\d{4}-\d{2}">Puestos</);
  expect(html).toMatch(
    /href="\/cobertura\/personas\?month=\d{4}-\d{2}">Personas</,
  );
  // Sin permiso de cobertura no aparece el bloque.
  setup(true, [row()]);
  expect(await render()).not.toContain('aria-label="Cobertura del mes"');
});

// Verificación independiente del PR #368: `/cobertura` pide `plan` o
// `read_agenda` además de la cobertura (`calendar_overview` responde Forbidden y
// la página da 404). Un Responsable que perdió «Consultar agenda» seguía viendo
// «Puestos» en la Lista y caía en un 404.
it("«Cobertura del mes» no ofrece Puestos si /cobertura va a dar 404", async () => {
  setup(true, [row()]);
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation((name: string, args?: { p_permission?: string }) => {
    if (name === "can_view_coverage")
      return Promise.resolve({ data: true, error: null });
    if (
      name === "has_permission" &&
      ["plan", "read_agenda"].includes(args?.p_permission ?? "")
    )
      return Promise.resolve({ data: false, error: null });
    return base(name);
  });
  expect(await render()).not.toContain('aria-label="Cobertura del mes"');
});
