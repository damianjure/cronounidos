import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rows: vi.fn(),
  rpc: vi.fn(),
  live: vi.fn(),
  cancel: vi.fn(),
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
vi.mock("@/components/editor/cancel-meeting-form", async (original) => {
  const real =
    await original<typeof import("@/components/editor/cancel-meeting-form")>();
  return {
    ...real,
    CancelMeetingForm: (
      props: Parameters<typeof real.CancelMeetingForm>[0],
    ) => {
      m.cancel(props);
      return real.CancelMeetingForm(props);
    },
  };
});
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
import Schedule from "../src/app/(interno)/cronograma/page";
import { cssValue } from "./helpers/css-rules";
import { createElement } from "react";
import { CronogramaTeams } from "../src/components/meeting/cronograma-faces";
import { faceSummary } from "../src/lib/cronograma-header";
import { readAppCss } from "./helpers/app-css";

type Row = {
  id: string;
  title: string;
  date: string;
  status: string;
  version: number;
  draft_revision_id: string | null;
  published_revision_id: string | null;
  start_local_time?: string;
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
// The list itself: the «Estado» filter also names «Publicada».
const rowsOf = (html: string) =>
  [...html.matchAll(/<ul class="member-list schedule-list"[\s\S]*?<\/ul>/g)]
    .map((match) => match[0])
    .join("");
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
  expect(html).toContain("<h1>Reuniones</h1>");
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
  setup(true, [row({ start_local_time: "10:30:00" })]);
  const html = await render();
  const [, rowMenu] = menus(html);
  expect(html).toContain('<time dateTime="2026-11-08">');
  // Title first, then one line with the start time and the state pills.
  expect(html).toMatch(
    /<h3><a [^>]*>Reunión general<\/a><\/h3><div class="schedule-meta"><span class="muted"><span class="schedule-meta-day">Dom 08\/11 · <\/span><time dateTime="10:30">10:30<\/time><\/span><span class="st[^"]*" data-state="draft"[^>]*>Borrador<\/span>/,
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
  // Tanda 7: «publicada» is the normal state, so it is not repeated per row.
  expect(rowsOf(html)).not.toContain("Publicada");
  expect(rowsOf(html)).not.toContain("✓");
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
it("«Cancelar reunión» knows whether it was published and whether its day passed", async () => {
  const told = async (over: Partial<Row>, params?: Record<string, string>) => {
    m.cancel.mockClear();
    setup(true, [row(over)]);
    await render(params);
    const { published, past } = m.cancel.mock.calls[0][0];
    return { published, past };
  };
  const live = { status: "published", published_revision_id: "p" };
  expect(await told({ date: "2099-01-04" })).toEqual({
    published: false,
    past: false,
  });
  expect(await told({ ...live, date: "2099-01-04" })).toEqual({
    published: true,
    past: false,
  });
  expect(
    await told({ ...live, date: "2020-01-05" }, { view: "history" }),
  ).toEqual({ published: true, past: true });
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

it("la Lista ofrece las tres vistas, y «Cobertura» solo a quien puede verla", async () => {
  setup(true, [row()]);
  expect(views(await render({ month: "2029-11" }))).not.toContain("Cobertura");
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation((name: string) =>
    name === "can_view_coverage"
      ? Promise.resolve({ data: true, error: null })
      : base(name),
  );
  const html = await render({ month: "2029-11" });
  // Each one keeps the month.
  expect(views(html)).toContain('href="/calendario?month=2029-11"');
  expect(views(html)).toContain('href="/cobertura?month=2029-11"');
  expect(html).not.toContain("Cobertura del mes");
  for (const name of ["calendar_overview", "people_matrix"])
    expect(m.rpc).not.toHaveBeenCalledWith(name, expect.anything());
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

it("ignora un mes inválido y no lo interpola en ningún enlace", async () => {
  setup(true, [row()]);
  for (const month of ["2029-13", "1999-12", "2029-11&x=1"]) {
    const html = await render({ month });
    expect(html).not.toContain("month=");
    expect(html).not.toContain(month);
  }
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
    "schedule-search-toggle",
    "filter-pills",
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
  expect(views(html)).toBe("");
  expect(html).not.toContain("filter-pills");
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
  expect(views(html)).toContain("Calendario");
});

const views = (html: string) =>
  html.match(
    /<nav [^>]*aria-label="Vista de reuniones"[^>]*>[\s\S]*?<\/nav>/,
  )?.[0] ?? "";
const nav = (html: string) =>
  html.match(/<nav class="filter-pills"[^>]*>[\s\S]*?<\/nav>/)?.[0] ?? "";
const labels = (html: string) =>
  [...nav(html).matchAll(/<a [^>]*>([\s\S]*?)<\/a>/g)].map((match) =>
    match[1].replace(/<[^>]+>/g, "").replace(/\d+$/, ""),
  );

it("un solo selector: Próximas · Mías · Historial, sin la segunda fila de períodos", async () => {
  setup(true, [row()]);
  const html = await render();
  expect(labels(html)).toEqual(["Próximas", "Mías", "Historial"]);
  expect(html).not.toContain("schedule-periods");
  expect(html).not.toContain("Mis reuniones");
  expect(html).not.toContain(">Todas<");
  expect(nav(html)).toMatch(/aria-current="page"[^>]*>Próximas/);
  // Each state is one link of the same row and keeps the rest of the list's state.
  expect(nav(html)).toContain(
    'href="/cronograma?view=upcoming&amp;scope=mine"',
  );
  expect(nav(html)).toContain('href="/cronograma?view=history"');
});
it("«Mías» solo acompaña a «Próximas»: el historial no la ofrece", async () => {
  setup(true, [row({ status: "finished" })]);
  const html = await render({ view: "history" });
  expect(labels(html)).toEqual(["Próximas", "Historial"]);
  expect(nav(html)).toMatch(/aria-current="page"[^>]*>Historial/);
  expect(nav(html)).not.toContain("scope=mine");
});
it("«Mías» marcada es la lista de las propias, y volver a «Próximas» las suelta", async () => {
  setup(true, [row()]);
  const html = await render({ scope: "mine" });
  expect(nav(html)).toMatch(/aria-current="page"[^>]*>Mías/);
  expect(nav(html)).not.toMatch(/aria-current="page"[^>]*>Próximas/);
  expect(nav(html)).toMatch(/href="\/cronograma\?view=upcoming"[^>]*>Próximas/);
});
it("el selector es un objetivo táctil de 44 px", () => {
  expect(readAppCss()).toMatch(
    /:is\(\.section-tabs, \.view-tabs, \.filter-pills\) > :is\(a, button\) \{[^}]*min-height: var\(--size-touch\)/,
  );
});

it("«Con cambios sin publicar» es una marca solo para quien edita", async () => {
  const changed = row({
    status: "published",
    published_revision_id: "p",
    draft_revision_id: "d",
  });
  setup(true, [changed]);
  expect(await render()).toContain("Con cambios sin publicar");
  setup(false, [changed]);
  expect(await render()).not.toContain("Con cambios sin publicar");
});
it("una reunión publicada y sin cambios no lleva ninguna pastilla", async () => {
  setup(true, [
    row({
      status: "published",
      published_revision_id: "p",
      draft_revision_id: null,
    }),
  ]);
  const html = await render();
  expect(rowsOf(html)).not.toContain("schedule-state");
  expect(rowsOf(html)).not.toContain("Publicada");
});
const coverage = (statuses: string[]) =>
  faceSummary(
    statuses.map((status, i) => ({
      personId: `p${i}`,
      personName: `Persona ${i}`,
      status: status as "confirmed" | "pending",
      teamName: "Música",
    })),
    statuses.map((status) => ({
      teamName: "Música",
      priority: "required",
      status: status as "confirmed" | "pending",
    })),
  )!;
const teams = (statuses: string[]) =>
  renderToStaticMarkup(
    createElement(CronogramaTeams, {
      summary: coverage(statuses),
      meetingId: row().id,
    }),
  );
it("la cobertura de la fila dice «N de M puestos confirmados», sin repetir la fecha", () => {
  const html = teams(["confirmed", "pending"]);
  expect(html).toContain("<strong>1 de 2</strong>");
  expect(html).not.toContain("<time");
});
it("sin nadie confirmado no dibuja la barra vacía", () => {
  const html = teams(["pending", "pending"]);
  expect(html).toContain("<strong>0 de 2</strong>");
  expect(html).not.toContain('role="progressbar"');
  expect(teams(["confirmed", "pending"])).toContain('role="progressbar"');
});
it.each([
  [1, "1 no puede"],
  [2, "2 no pueden"],
])("la fila concuerda con cuántos no pueden (%i)", (count, text) => {
  const summary = faceSummary(
    Array.from({ length: count }, (_, i) => ({
      personId: `p${i}`,
      personName: `Persona ${i}`,
      status: "unavailable",
      teamName: "Música",
    })),
    Array.from({ length: count }, () => ({
      teamName: "Música",
      priority: "required",
      status: "unavailable",
    })),
  )!;
  const html = renderToStaticMarkup(
    createElement(CronogramaTeams, { summary, meetingId: row().id }),
  );
  expect(html.replace(/<!-- -->/g, "")).toContain(`>${text}</span>`);
});

it("la pastilla de un equipo se lee con las mismas palabras que muestra", () => {
  const summary = faceSummary(
    [
      {
        personId: "p1",
        personName: "Persona 1",
        status: "confirmed",
        teamName: "Producción",
      },
    ],
    (["confirmed", "pending"] as const).map((status) => ({
      teamName: "Producción",
      priority: "required",
      status,
    })),
  )!;
  const html = renderToStaticMarkup(
    createElement(CronogramaTeams, { summary, meetingId: row().id }),
  ).replace(/<!-- -->/g, "");
  const chip = html.match(
    /<button[^>]*class="team-chip"[^>]*>.*?<\/button>/,
  )![0];
  expect(chip).not.toContain("aria-label");
  expect(chip).toContain("<b>1/2</b>");
  expect(chip.replace(/<[^>]+>/g, "")).toMatch(/1\/2 puestos confirmados/);
});

const days = (html: string) =>
  [...html.matchAll(/<h2 class="schedule-day[^>]*>(.*?)<\/h2>/g)].map((match) =>
    match[1].replace(/<[^>]+>/g, ""),
  );
const second = "22222222-2222-4222-8222-222222222222";
const third = "33333333-3333-4333-8333-333333333333";

it("agrupa las reuniones bajo el día, una sola vez por día y en el orden de la lista", async () => {
  setup(true, [
    row({ title: "Uno", date: "2026-12-25" }),
    row({ id: second, title: "Dos", date: "2026-12-25" }),
    row({ id: third, title: "Tres", date: "2026-12-26" }),
  ]);
  const html = await render();
  expect(days(html)).toEqual(["vie 25 dic", "sáb 26 dic"]);
  const groups = html.split('class="schedule-day-group"').slice(1);
  expect(groups).toHaveLength(2);
  expect(groups[0]).toContain("Uno");
  expect(groups[0]).toContain("Dos");
  expect(groups[0]).not.toContain("Tres");
  expect(groups[1]).toContain("Tres");
});

it("la fila no repite la fecha: la dice el día del grupo", async () => {
  setup(true, [row({ date: "2026-12-25", start_local_time: "20:00:00" })]);
  const html = await render();
  expect(rowsOf(html)).not.toContain("25 dic");
  expect(rowsOf(html)).toContain(">20:00</time>");
});

it("la fila sin «⋯» muestra una flecha; la que tiene menú, el menú", async () => {
  setup(false, [row()]);
  expect(rowsOf(await render())).toContain("schedule-chevron");
  setup(true, [row()]);
  expect(rowsOf(await render())).not.toContain("schedule-chevron");
});

it("los filtros y la lupa van en una fila; las vistas, en el encabezado", async () => {
  setup(true, [row()]);
  const html = await render();
  expect(html).toMatch(
    /<div class="page-heading">[\s\S]*?aria-label="Vista de reuniones"[\s\S]*?<div class="schedule-views"><nav class="filter-pills"[\s\S]*?<\/nav><button [^>]*aria-label="Buscar reunión"/,
  );
  expect(html).not.toContain("Ver como calendario");
});
it("en computadora la primera reunión queda elegida sin perder el enlace a su página", async () => {
  setup(true, [row()]);
  const html = await render();
  expect(html).toContain(`href="/cronograma/${row().id}/ver"`);
  // The server draws the phone: the panel fills in only on a wide screen.
  expect(html).not.toContain("desk-ink");
  expect(html).toContain("desk-week");
});

const toggle = (html: string) =>
  html.match(/<button [^>]*aria-label="Buscar reunión"[^>]*>/)?.[0] ?? "";
const searchBar = (html: string) =>
  html.match(/<div[^>]*class="schedule-bar"[^>]*>/)?.[0] ?? "";

it("el buscador y «Filtros» quedan cerrados detrás del botón de la fila de filtros", async () => {
  setup(true, [row()]);
  const html = await render();
  expect(toggle(html)).toContain('aria-expanded="false"');
  expect(toggle(html)).toContain('aria-controls="schedule-search"');
  expect(searchBar(html)).toContain('id="schedule-search"');
  expect(searchBar(html)).toContain("hidden");
  // The button sits in the filter row, not in the page header.
  expect(html.indexOf(toggle(html))).toBeGreaterThan(
    html.indexOf('class="schedule-views"'),
  );
});
it.each<Record<string, string>>([{ q: "Reu" }, { status: "draft" }])(
  "con una búsqueda o un filtro aplicado (%o) el buscador ya está abierto",
  async (params) => {
    setup(true, [row()]);
    const html = await render(params);
    expect(toggle(html)).toContain('aria-expanded="true"');
    expect(searchBar(html)).not.toContain("hidden");
  },
);
it("sin nada que buscar no hay botón de búsqueda", async () => {
  setup(false, []);
  expect(toggle(await render())).toBe("");
});
