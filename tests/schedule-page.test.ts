import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rows: vi.fn(),
  rpc: vi.fn(),
  live: vi.fn(),
  total: null as number | null,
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
import { argentinaDate } from "@/lib/schedule-list";
import { monthRange } from "@/lib/calendar/model";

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
      data:
        name === "can_edit_meetings"
          ? canEdit
          : name === "calendar_overview"
            ? { meetings: [], upcoming: [] }
            : noteTeams,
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
  [
    ...html.matchAll(/<details class="overflow-menu[^"]*"[\s\S]*?<\/details>/g),
  ].map((match) => match[0]);

beforeEach(() => {
  vi.resetAllMocks();
  m.total = null;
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
            Promise.resolve({ data: [], count: m.total, error: null }).then(
              resolve,
            );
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
  // DECISIONS 11/12/2026: the program's state is a pill next to the title; the
  // team coverage is a separate row of rings under it.
  expect(html).toMatch(
    /<div class="schedule-head"><h2>.*?<\/h2><span class="pill[^"]*" data-state="draft"/,
  );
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
it("con la lista vacía y sin filtros no se dibujan el buscador ni «Filtros»", async () => {
  setup(true, []);
  const html = await render();
  expect(form(html)).toBe("");
  expect(html).toContain("Todavía no hay reuniones próximas");
});
it("con la lista vacía pero una búsqueda activa, el buscador sigue para poder cambiarla", async () => {
  setup(true, []);
  expect(form(await render({ q: "zzz" }))).toContain('name="q"');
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

it("la fila pone la cobertura del equipo resumida, aparte del estado del programa", () => {
  const page = readFileSync("src/app/(interno)/cronograma/page.tsx", "utf8");
  expect(page).toMatch(/<CronogramaTeams\s+summary=/);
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

it("conserva el mes elegido en ambas vistas y accesos, y consulta ese mes", async () => {
  setup(true, []);
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation((name: string, args?: { p_permission?: string }) =>
    name === "can_view_coverage" ||
    (name === "has_permission" && args?.p_permission === "plan")
      ? Promise.resolve({ data: true, error: null })
      : base(name),
  );
  const html = await render({ month: "2029-11" });
  expect(html).toContain('href="/calendario?month=2029-11">Calendario</a>');
  expect(html).toContain('href="/cronograma?month=2029-11">Lista</a>');
  expect(html).toContain('href="/cobertura?month=2029-11">Puestos</a>');
  expect(html).toContain(
    'href="/cobertura/personas?month=2029-11">Personas</a>',
  );
  expect(m.rpc).toHaveBeenCalledWith("calendar_overview", {
    p_org: "org",
    p_from: "2029-11-01",
    p_to: "2029-12-01",
  });
});

it("conserva el mes al cambiar de pestaña, de página o de filtro en Lista", async () => {
  setup(true, []);
  const html = await render({ month: "2029-11", page: "2" });
  // Every list link keeps the month, so pills, periods and pagination agree.
  const listLinks = [...html.matchAll(/href="(\/cronograma\?[^"]*)"/g)].map(
    (match) => match[1],
  );
  expect(listLinks.length).toBeGreaterThan(0);
  expect(listLinks.filter((link) => !link.includes("month=2029-11"))).toEqual(
    [],
  );
  // The filter form submits through GET, so the month must travel hidden.
  expect(html).toContain('name="month" value="2029-11"');
});

it("ignora un mes inválido y conserva el mes actual sin interpolar el parámetro", async () => {
  setup(true, []);
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation((name: string, args?: { p_permission?: string }) =>
    name === "can_view_coverage" ||
    (name === "has_permission" && args?.p_permission === "plan")
      ? Promise.resolve({ data: true, error: null })
      : base(name),
  );
  for (const month of ["2029-13", "1999-12", "2029-11&x=1"]) {
    const html = await render({ month });
    expect(html).toContain(
      `href="/cobertura?month=${argentinaDate().slice(0, 7)}">Puestos</a>`,
    );
    expect(html).not.toContain(month);
  }
});

const calendarMeeting = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Reunión general",
  date: argentinaDate(),
  draft: false,
  hasDraftChanges: false,
  typeName: null,
  typeColor: "#64748b",
  total: 0,
  confirmed: 0,
  pending: 0,
  unavailable: 0,
  vacant: 0,
  criticalMissing: false,
};

it("no ofrece Personas a una editora sin permiso para asignar en el mes con reuniones", async () => {
  setup(true, []);
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation((name: string, args?: { p_permission?: string }) => {
    if (name === "calendar_overview")
      return Promise.resolve({
        data: { meetings: [calendarMeeting], upcoming: [] },
        error: null,
      });
    if (name === "can_staff_meeting")
      return Promise.resolve({ data: false, error: null });
    if (
      name === "can_view_coverage" ||
      (name === "has_permission" && args?.p_permission === "plan")
    )
      return Promise.resolve({ data: true, error: null });
    return base(name);
  });
  const html = await render();
  expect(html).toMatch(/href="\/cobertura\?month=\d{4}-\d{2}">Puestos</);
  expect(html).not.toContain('href="/cobertura/personas?month=');
  expect(m.rpc).not.toHaveBeenCalledWith("people_matrix", expect.anything());
});

it("omite Personas y no consulta la matriz si falla la verificación de asignación", async () => {
  setup(true, []);
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation((name: string, args?: { p_permission?: string }) => {
    if (name === "calendar_overview")
      return Promise.resolve({
        data: { meetings: [calendarMeeting], upcoming: [] },
        error: null,
      });
    if (name === "can_staff_meeting")
      return Promise.resolve({ data: null, error: { message: "error" } });
    if (name === "has_permission" && args?.p_permission === "plan")
      return Promise.resolve({ data: true, error: null });
    return base(name);
  });
  expect(await render()).not.toContain('href="/cobertura/personas?month=');
  expect(m.rpc).not.toHaveBeenCalledWith("people_matrix", expect.anything());
});

it("ofrece Personas con acceso por equipo aunque no sea editora", async () => {
  setup(false, []);
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation((name: string, args?: { p_permission?: string }) => {
    if (name === "calendar_overview")
      return Promise.resolve({
        data: { meetings: [calendarMeeting], upcoming: [] },
        error: null,
      });
    if (name === "can_staff_meeting")
      return Promise.resolve({ data: true, error: null });
    if (name === "people_matrix")
      return Promise.resolve({ data: [], error: null });
    if (
      name === "can_view_coverage" ||
      (name === "has_permission" && args?.p_permission === "plan")
    )
      return Promise.resolve({ data: true, error: null });
    return base(name);
  });
  const html = await render();
  expect(html).toMatch(
    /href="\/cobertura\/personas\?month=\d{4}-\d{2}">Personas</,
  );
  expect(html).toMatch(/href="\/cobertura\?month=\d{4}-\d{2}">Puestos</);
  const month = argentinaDate().slice(0, 7);
  const range = monthRange(month);
  expect(m.rpc).toHaveBeenCalledWith("calendar_overview", {
    p_org: "org",
    p_from: range.from,
    p_to: range.to,
  });
  expect(m.rpc).toHaveBeenCalledWith("can_staff_meeting", {
    p_meeting: calendarMeeting.id,
  });
  expect(m.rpc).toHaveBeenCalledWith("people_matrix", {
    p_meeting: calendarMeeting.id,
  });
});

it("en un mes vacío Personas usa la misma condición de edición que el destino", async () => {
  for (const canEdit of [true, false]) {
    setup(canEdit, []);
    const base = m.rpc.getMockImplementation()!;
    m.rpc.mockImplementation(
      (name: string, args?: { p_permission?: string }) =>
        name === "has_permission" && args?.p_permission === "read_agenda"
          ? Promise.resolve({ data: true, error: null })
          : base(name),
    );
    const html = await render();
    expect(html.includes('href="/cobertura/personas?month=')).toBe(canEdit);
    expect(m.rpc).not.toHaveBeenCalledWith(
      "can_staff_meeting",
      expect.anything(),
    );
  }
});

it("omite Personas si no se puede consultar el mes", async () => {
  setup(true, []);
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation((name: string, args?: { p_permission?: string }) => {
    if (name === "calendar_overview")
      return Promise.resolve({ data: null, error: { message: "error" } });
    if (name === "has_permission" && args?.p_permission === "plan")
      return Promise.resolve({ data: true, error: null });
    return base(name);
  });
  expect(await render()).not.toContain('href="/cobertura/personas?month=');
});

it("no ofrece Personas si la matriz rechaza a quien puede asignar", async () => {
  setup(false, []);
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation((name: string, args?: { p_permission?: string }) => {
    if (name === "calendar_overview")
      return Promise.resolve({
        data: { meetings: [calendarMeeting], upcoming: [] },
        error: null,
      });
    if (name === "can_staff_meeting")
      return Promise.resolve({ data: true, error: null });
    if (name === "people_matrix")
      return Promise.resolve({ data: null, error: { message: "Forbidden" } });
    if (
      name === "can_view_coverage" ||
      (name === "has_permission" && args?.p_permission === "read_agenda")
    )
      return Promise.resolve({ data: true, error: null });
    return base(name);
  });
  expect(await render()).not.toContain('href="/cobertura/personas?month=');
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
it("primera vez: solo el título, el menú y una tarjeta para armar la primera", async () => {
  m.total = 0;
  setup(true, []);
  const html = await render();
  expect(html).toContain("<h1>Reuniones</h1>");
  expect(menus(html)).toHaveLength(1);
  expect(html).toContain("Armá tu primera reunión");
  expect(html).toContain("Elegís cuándo es y qué equipos participan.");
  expect(html.match(/href="\/cronograma\/nueva"/g)).toHaveLength(1);
  for (const hidden of [
    "Vista de reuniones",
    "folder-pills",
    "Período de reuniones",
    "Cobertura del mes",
  ])
    expect(html).not.toContain(hidden);
});
it("sin próximas pero con historial: la misma tarjeta, «la próxima», y «Ver historial»", async () => {
  setup(true, []);
  m.total = 3;
  const html = await render();
  expect(html).toContain("Armá la próxima reunión");
  expect(html).not.toContain("Armá tu primera reunión");
  expect(html).toContain('href="/cronograma/nueva"');
  expect(html).toContain('href="/cronograma?view=history');
  expect(html).toContain("Ver historial");
  expect(html).not.toContain("Vista de reuniones");
  expect(html).not.toContain("folder-pills");
  expect(html).not.toContain("Cobertura del mes");
});

it("la primera vez no ofrece historial", async () => {
  setup(true, []);
  m.total = 0;
  expect(await render()).not.toContain("Ver historial");
});

it("primera vez no cambia lo que ve quien no edita reuniones", async () => {
  m.total = 0;
  setup(false, []);
  const html = await render();
  expect(html).not.toContain("Armá tu primera reunión");
  expect(html).toContain("Vista de reuniones");
});
