import { beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  nav: vi.fn(),
  meetings: vi.fn(),
  byId: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.nav }));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({
      children,
      disabled,
      variant,
      ...rest
    }: {
      children: import("react").ReactNode;
      disabled?: boolean;
      variant?: string;
      "data-blocked"?: boolean;
      "aria-pressed"?: boolean;
    }) =>
      React.createElement(
        "button",
        {
          ...(rest["aria-pressed"]
            ? { "data-variant": variant, "aria-pressed": true }
            : {}),
          ...(rest["data-blocked"] ? { disabled, "data-blocked": true } : {}),
        },
        children,
      ),
  };
});
vi.mock("@/components/area/task-form", () => ({ TaskForm: () => null }));
import MyArea from "../src/app/(interno)/mi-area/page";
import { readAppCss } from "./helpers/app-css";

const uid = (n: number) =>
  `30000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const chain = (result: () => unknown, rows: unknown[] = []) => {
  const c: Record<string, unknown> = {};
  for (const k of ["select", "eq", "gte", "in", "order"]) c[k] = () => c;
  c.limit = () => Promise.resolve(result());
  c.maybeSingle = () =>
    Promise.resolve(m.byId() ?? { data: null, error: null });
  c.then = (ok: (v: unknown) => unknown) =>
    Promise.resolve({ data: rows, error: null }).then(ok);
  return c;
};
const mount = (areas: { teamId: string; name: string; level: string }[]) => {
  m.nav.mockResolvedValue({ admin: false, special: null, areas });
  m.meetings.mockReturnValue({
    data: [
      {
        id: uid(1),
        title: "Encuentro A",
        date: "2099-11-01",
        status: "published",
      },
      { id: uid(2), title: "Encuentro B", date: "2099-11-08", status: "draft" },
    ],
    error: null,
  });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: {
      rpc: () =>
        Promise.resolve({
          data: null,
          error: { code: "42501", message: "Forbidden" },
        }),
      from: () => chain(m.meetings),
    },
  });
};
// The page renders an async server component, so resolve it with prerender.
const render = async (params: Record<string, string> = {}) => {
  const { prelude } = await prerender(
    await MyArea({ searchParams: Promise.resolve(params) }),
  );
  // prerender separates adjacent text nodes with comments; drop them.
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
beforeEach(() => vi.resetAllMocks());

it("picks area and meeting with two selects in a plain GET form", async () => {
  mount([
    { teamId: uid(10), name: "Música", level: "collaborator" },
    { teamId: uid(11), name: "Multimedia", level: "collaborator" },
  ]);
  const html = await render();
  expect(html).toMatch(/<form[^>]*method="get"/);
  expect(html).toMatch(/<select[^>]*name="area"/);
  expect(html).toMatch(/<select[^>]*name="meeting"/);
  expect(html).not.toContain('aria-label="Equipos"');
  expect(html).not.toContain('aria-label="Reuniones"');
  expect(html).toContain("8 nov · Encuentro B");
});

it("marks the current area and meeting as selected", async () => {
  mount([
    { teamId: uid(10), name: "Música", level: "collaborator" },
    { teamId: uid(11), name: "Multimedia", level: "collaborator" },
  ]);
  const html = await render({ area: uid(11), meeting: uid(2) });
  expect(html).toMatch(new RegExp(`<option value="${uid(11)}" selected`));
  expect(html).toMatch(new RegExp(`<option value="${uid(2)}" selected`));
  expect(html).toContain("<h1>Multimedia</h1>");
});

it("shows no area select when there is a single area", async () => {
  mount([{ teamId: uid(10), name: "Música", level: "collaborator" }]);
  const html = await render();
  expect(html).not.toMatch(/<select[^>]*name="area"/);
  expect(html).toMatch(/<select[^>]*name="meeting"/);
});

const withPrep = (rpc: () => unknown) => {
  mount([{ teamId: uid(10), name: "Música", level: "collaborator" }]);
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: {
      rpc: () => Promise.resolve(rpc()),
      from: () => chain(m.meetings),
    },
  });
};
it("a person without tasks here is told so, not shown a failure", async () => {
  withPrep(() => ({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  }));
  const html = await render();
  expect(html).toContain("Sin tareas en esta reunión");
  expect(html).not.toContain("No se pudo cargar tu equipo");
});
it.each([
  ["an RPC error", { data: null, error: { message: "timeout" } }],
  ["a malformed payload", { data: { nope: 1 }, error: null }],
])("%s reads as a load failure, not as having no tasks", async (_, result) => {
  withPrep(() => result);
  const html = await render();
  expect(html).toContain("No se pudo cargar tu equipo");
  expect(html).not.toContain("Sin tareas en esta reunión");
});
const task = (n: number, over: Record<string, unknown>) => ({
  id: uid(n),
  title: `Tarea ${n}`,
  note: null,
  required: false,
  done: false,
  doneAt: null,
  doneByProduction: false,
  canClose: false,
  assignees: [],
  ...over,
});
const prep = (tasks: unknown[]) => ({
  data: {
    meetingId: uid(1),
    teamId: uid(10),
    state: "pending",
    canManage: false,
    tasks,
  },
  error: null,
});
const mine = [
  {
    personId: uid(50),
    name: "Ines Demo",
    responsible: false,
    hasAccount: true,
  },
];
const prepFor = (tasks: unknown[], over: Record<string, unknown> = {}) => {
  const base = prep(tasks);
  return { ...base, data: { ...base.data, me: uid(50), ...over } };
};
it("the next step is the first unfinished required task of the viewer", async () => {
  withPrep(() =>
    prepFor([
      task(20, { required: true }),
      task(21, { assignees: mine }),
      task(22, { required: true, assignees: mine }),
      task(23, { required: true, done: true, assignees: mine }),
    ]),
  );
  const html = await render();
  expect(html).toContain("Tu próximo paso");
  expect(html).toMatch(/area-next-title"><a[^>]*>Tarea 22</);
  expect(html).toContain(`href="#tarea-${uid(22)}"`);
  expect(html).toContain(`id="tarea-${uid(22)}"`);
});
it("shows no next step when nothing unfinished is the viewer's", async () => {
  withPrep(() =>
    prepFor([
      task(20, { required: true }),
      task(21, { done: true, assignees: mine }),
    ]),
  );
  expect(await render()).not.toContain("Tu próximo paso");
});
it("only someone with a task is told they mark their own", async () => {
  withPrep(() => prepFor([task(21, { assignees: mine })]));
  expect(await render()).toContain("vos marcás tus tareas");
  withPrep(() => prepFor([task(21, {})]));
  const html = await render();
  expect(html).toContain("Lo cambia la persona responsable del equipo.");
  expect(html).not.toContain("vos marcás tus tareas");
});
it("opens the block whose indication was just saved and says it there", async () => {
  mount([{ teamId: uid(10), name: "Música", level: "collaborator" }]);
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: {
      rpc: (name: string) =>
        Promise.resolve(
          name === "list_area_prep"
            ? prep([])
            : name === "list_area_blocks"
              ? { data: [{ blockKey: uid(60), name: "Alabanza" }], error: null }
              : { data: [], error: null },
        ),
      from: () => chain(m.meetings),
    },
  });
  const html = await render({ ok: "indicacion", bloque: uid(60) });
  expect(html).toMatch(
    /<details open=""><summary><span class="team-dot"[^>]*>.*?<\/span><span>Alabanza/,
  );
  expect(html.match(/Indicación guardada\./g)).toHaveLength(1);
});
it("marks pending area state as pending, never as ready", async () => {
  withPrep(() => prep([]));
  const html = await render();
  expect(html).toMatch(
    /class="st" data-tone="neutral"[^>]*>.*Pendiente<\/span>/,
  );
});

it("whoever sets the state sees it once, in a soft segmented control", async () => {
  withPrep(() => prepFor([], { canManage: true }));
  const html = await render();
  expect(html).toContain(">Preparación</h2>");
  expect(html).not.toContain('class="st"');
  expect(html).toContain("Sin tareas necesarias: marcala lista cuando esté.");
  expect(html.match(/>Pendiente</g)).toHaveLength(1);
  expect(html).toMatch(
    /<button data-variant="outline" aria-pressed="true">Pendiente</,
  );
  expect(html).not.toContain('data-variant="default"');
  const css = readAppCss();
  expect(css).toMatch(
    /\.area-state \.area-state-choice > button\[aria-pressed="true"\] \{ background: var\(--wash\); color: var\(--accent\);/,
  );
});

const outside = uid(9);
it("opens the requested meeting even when it is not among the first six", async () => {
  mount([{ teamId: uid(10), name: "Música", level: "collaborator" }]);
  m.byId.mockReturnValue({
    data: {
      id: outside,
      title: "Encuentro lejano",
      date: "2099-12-20",
      status: "published",
    },
    error: null,
  });
  const html = await render({ meeting: outside });
  expect(html).toContain("Encuentro lejano");
  expect(html).toMatch(new RegExp(`<option value="${outside}" selected`));
  expect(html).not.toContain("Encuentro A</p>");
});
it("says so, and shows no other meeting, when the requested one cannot be opened", async () => {
  mount([{ teamId: uid(10), name: "Música", level: "collaborator" }]);
  m.byId.mockReturnValue({ data: null, error: null });
  const html = await render({ meeting: outside });
  expect(html).toContain("No encontramos esa reunión");
  expect(html).not.toContain("Sin tareas en esta reunión");
  expect(html).not.toContain('<p class="muted">Encuentro A</p>');
});
it("a failed meeting list is an error with a retry, not an empty list", async () => {
  mount([{ teamId: uid(10), name: "Música", level: "collaborator" }]);
  m.meetings.mockReturnValue({ data: null, error: { message: "boom" } });
  const html = await render();
  expect(html).toContain("No se pudieron cargar las reuniones");
  expect(html).toContain("Reintentar");
  expect(html).not.toContain("No hay próximas reuniones para preparar");
});
it("an empty but successful list still says there are no meetings", async () => {
  mount([{ teamId: uid(10), name: "Música", level: "collaborator" }]);
  m.meetings.mockReturnValue({ data: [], error: null });
  const html = await render();
  expect(html).toContain("No hay próximas reuniones para preparar");
  expect(html).not.toContain("Reintentar");
});

// Admin and Programa Responsable see every team; the page must open their own
// and say why they see the others.
const teamRows = [
  { id: uid(11), name: "Multimedia", area_key: null },
  { id: uid(10), name: "Música", area_key: null },
  { id: uid(12), name: "Programa", area_key: "program" },
];
function mountPrivileged(
  context: Record<string, unknown>,
  areas: { teamId: string; name: string; level: string }[],
) {
  mount(areas);
  m.nav.mockResolvedValue({ special: null, areas, ...context });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: {
      rpc: () =>
        Promise.resolve({
          data: null,
          error: { code: "42501", message: "Forbidden" },
        }),
      from: (table: string) =>
        table === "teams" ? chain(m.meetings, teamRows) : chain(m.meetings),
    },
  });
}
it("opens an administrator's own team first and explains why every area is listed", async () => {
  mountPrivileged({ admin: true, programLevel: null }, [
    { teamId: uid(10), name: "Música", level: "collaborator" },
  ]);
  const html = await render();
  expect(html).toContain("<h1>Música</h1>");
  expect(html).toContain("Ves todos los equipos porque sos Admin");
  expect(html).toMatch(/<select[^>]*name="area"/);
});
it("Admin reaches the people of a team they do not lead; a Coordinador does not", async () => {
  mountPrivileged({ admin: true, programLevel: null }, []);
  const html = await render();
  expect(html).toContain("El equipo");
  expect(html).toMatch(/href="\/mi-area\/equipo\?area=[0-9a-f-]+"/);
  expect(html).toContain("tab=disponibilidad");
  // Only the Responsable keeps them.
  expect(html).not.toContain("tab=formaciones");
  mountPrivileged({ admin: false, programLevel: "responsible" }, []);
  expect(await render()).not.toContain("/mi-area/equipo?area=");
});
it("says which area it opened (the picker is right below) when the privileged person has no team", async () => {
  mountPrivileged({ admin: false, programLevel: "responsible" }, []);
  const html = await render();
  expect(html).toContain("<h1>Coordinación</h1>");
  expect(html).toContain(
    "Ves todos los equipos porque sos Coordinador de reunión",
  );
  expect(html).toMatch(/<select[^>]*name="area"/);
});
it("displays the program area as Coordinación by key without changing its link", async () => {
  mountPrivileged({ admin: false, programLevel: "responsible" }, [
    { teamId: uid(12), name: "Programa", level: "responsible" },
  ]);
  const html = await render();
  expect(html).toContain("<h1>Coordinación</h1>");
  expect(html).toContain(`href="/mi-area/equipo?area=${uid(12)}"`);
});

it("an Integrante gets no explanation: they only have their own areas", async () => {
  mount([{ teamId: uid(10), name: "Música", level: "collaborator" }]);
  expect(await render()).not.toContain("Ves todos los equipos");
});

it("R-16: an overdue task wears an alert pill, a pending one does not", async () => {
  withPrep(() =>
    prep([
      task(31, { required: true, dueDate: "2020-01-01", overdue: true }),
      task(32, { required: true }),
    ]),
  );
  const html = await render();
  expect(html).toMatch(/data-tone="bad"[^>]*>(<[^>]+>)*Vencida/);
  expect(html).not.toMatch(/data-tone="bad"[^>]*>(<[^>]+>)*Pendiente/);
});

it("R-25: with no upcoming meetings a person with two areas can still switch area", async () => {
  mount([
    { teamId: uid(10), name: "Media", level: "responsible" },
    { teamId: uid(11), name: "Alabanza", level: "responsible" },
  ]);
  m.meetings.mockReturnValue({ data: [], error: null });
  const html = await render();
  expect(html).toContain("No hay próximas reuniones para preparar");
  expect(html).toContain('aria-label="Equipos"');
  expect(html).toContain(`href="/mi-area?area=${uid(11)}"`);
  expect(html).toContain('aria-current="page"');
});

it("R-25: a single area gets no switcher when there are no meetings", async () => {
  mount([{ teamId: uid(10), name: "Media", level: "responsible" }]);
  m.meetings.mockReturnValue({ data: [], error: null });
  const html = await render();
  expect(html).not.toContain('aria-label="Equipos"');
});

// Etapa 4 (13/12/2026): «Mi equipo» y «Equipo» son una sola pantalla.
it("shows the meeting once, with the selects behind «Cambiar»", async () => {
  mount([{ teamId: uid(10), name: "Música", level: "collaborator" }]);
  const html = await render();
  expect(html).toMatch(/<h2[^>]*>Encuentro A<\/h2>/);
  expect(html).toMatch(
    /<summary class="button button-outline">Cambiar<\/summary>/,
  );
});

it("the Responsable reaches Personas, Disponibilidad and Formaciones below", async () => {
  mount([{ teamId: uid(10), name: "Música", level: "responsible" }]);
  const html = await render();
  expect(html).toContain(`href="/mi-area/equipo?area=${uid(10)}"`);
  expect(html).toContain(
    `href="/mi-area/equipo?area=${uid(10)}&amp;tab=disponibilidad"`,
  );
  expect(html).toContain(
    `href="/mi-area/equipo?area=${uid(10)}&amp;tab=formaciones"`,
  );
});

it("an Integrante gets no team pages", async () => {
  mount([{ teamId: uid(10), name: "Música", level: "collaborator" }]);
  expect(await render()).not.toContain("/mi-area/equipo");
});

it("a Responsable with no upcoming meeting still reaches the team pages", async () => {
  mount([{ teamId: uid(10), name: "Música", level: "responsible" }]);
  m.meetings.mockReturnValue({ data: [], error: null });
  const html = await render();
  expect(html).toContain("No hay próximas reuniones para preparar");
  expect(html).toContain("Personas");
});

it("opens the next meeting the team takes part in", async () => {
  mount([{ teamId: uid(10), name: "Música", level: "responsible" }]);
  const access = await m.access();
  access.client.from = (table: string) =>
    table === "meeting_teams"
      ? chain(m.meetings, [{ meeting_id: uid(2) }])
      : chain(m.meetings);
  m.access.mockResolvedValue(access);
  const html = await render();
  expect(html).toMatch(/<h2[^>]*>Encuentro B<\/h2>/);
});

// E18 T13: a person who left the team waits «en revisión» on a restored task.
const waitingTask = (manage: boolean) => {
  const person = (n: number, over: Record<string, unknown>) => ({
    personId: uid(n),
    name: `Persona ${n}`,
    responsible: false,
    hasAccount: true,
    reviewPending: false,
    ...over,
  });
  withPrep(() => ({
    data: {
      ...prep([]).data,
      canManage: manage,
      tasks: [
        {
          ...task(21, {}),
          assignees: [person(60, { reviewPending: true }), person(61, {})],
        },
      ],
    },
    error: null,
  }));
};
it("the Responsable sees «Reasignar» and «Quitar de la tarea» for who left", async () => {
  waitingTask(true);
  const html = await render();
  expect(html).toContain("Persona 60</strong> salió del equipo");
  expect(html).toContain("Reasignar");
  expect(html).toContain("Quitar de la tarea");
  expect(html).toContain(`name="person" value="${uid(60)}"`);
  // Persona 61 is already on the task: not offered again.
  expect(html).not.toMatch(/<form[^>]*aria-label="Revisar a Persona 61"/);
});
it("who cannot manage the team's tasks sees the notice but no buttons", async () => {
  waitingTask(false);
  const html = await render();
  expect(html).toContain("salió del equipo: revisar");
  expect(html).not.toContain("Quitar de la tarea");
});

it.each([
  [1, "Para marcarlo «Lista» falta 1 tarea necesaria."],
  [2, "Para marcarlo «Lista» faltan 2 tareas necesarias."],
])("blocks «Lista» with %i necesaria tasks pending", async (n, copy) => {
  withPrep(() =>
    prepFor(
      Array.from({ length: n }, (_, i) => task(20 + i, { required: true })),
      { canManage: true },
    ),
  );
  const html = await render();
  expect(html).toContain(copy);
  expect(html).toMatch(/<button disabled="" data-blocked="true">Lista</);
});
it("leaves «Lista» available when only optional tasks are pending", async () => {
  withPrep(() =>
    prepFor([task(20, { required: true, done: true }), task(21, {})], {
      canManage: true,
    }),
  );
  const html = await render();
  expect(html).not.toContain("Para marcarlo «Lista»");
  expect(html).toContain("<button>Lista</button>");
});
