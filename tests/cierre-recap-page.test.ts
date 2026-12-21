import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  nav: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  useRouter: () => ({ refresh: vi.fn() }),
  unstable_rethrow: () => {},
}));
vi.mock("@/components/meeting/meeting-nav", () => ({ MeetingNav: () => null }));
vi.mock("@/lib/meeting-nav", async (original) => ({
  ...(await original<typeof import("@/lib/meeting-nav")>()),
  loadMeetingNav: m.nav,
}));
import Cierre from "../src/app/(interno)/cronograma/[id]/cierre/page";

const id = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const uuid = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
const live = {
  meetingId: id,
  revisionId: uuid(2),
  title: "Reunión dominical",
  timezone: "UTC",
  version: 9,
  canOperate: false,
  status: "finished",
  startedAt: "2026-11-22T13:00:00Z",
  closedAt: "2026-11-22T14:15:00Z",
  activeBlockId: null,
  serverNow: "2026-11-22T14:20:00Z",
  blocks: [
    {
      id: uuid(4),
      name: "Alabanza",
      durationSeconds: 900,
      plannedStart: "2026-11-22T13:08:00Z",
      actualStart: "2026-11-22T13:08:00Z",
      actualEnd: "2026-11-22T13:29:00Z",
      status: "finished",
    },
  ],
};
const note = (n: number, meetingId: string | null, extra = {}) => ({
  id: uuid(n),
  body: `Revisar el micrófono ${n}`,
  createdAt: "2026-11-22T14:00:00Z",
  author: "Ana",
  mine: false,
  meetingId,
  meetingTitle: null,
  teams: ["Sonido"],
  withMentions: false,
  replyCount: 0,
  lastReplyAt: null,
  lastReplyAuthor: null,
  lastReplyMine: null,
  unread: false,
  archived: false,
  ...extra,
});
const nav = {
  title: "Reunión dominical · 22 de noviembre",
  date: "2026-11-22",
  status: "finished",
  published: true,
  canPlan: true,
  canEdit: false,
  canShare: false,
  canStaff: false,
  teams: [],
  liveStarted: false as boolean,
};
const loaded = (data: typeof nav) => ({ kind: "loaded", data });
const ok = (data: unknown) => ({ data, error: null });
const forbidden = {
  data: null,
  error: { code: "42501", message: "Forbidden" },
};
const summary = {
  meetingId: id,
  title: nav.title,
  date: nav.date,
  status: nav.status,
  positions: {
    total: 5,
    unassigned: 1,
    pending: 2,
    confirmed: 2,
    criticalUnassigned: 1,
  },
  tasks: { total: 2, required: 1, requiredDone: 1, unclaimed: 1 },
  attention: [{ kind: "critical", label: "Falta consola" }],
  live: "finished",
};
const music = { id: uuid(1), name: "Música" };
const sound = { id: uuid(3), name: "Sonido" };
const attendee = {
  personId: uuid(7),
  name: "Ana de Música",
  state: "partial",
  effective: "partial",
  note: "Llegó tarde",
  setBy: "Pat Ficticia",
  setAt: "2026-11-22T15:00:00Z",
  history: [
    {
      from: null,
      to: "partial",
      at: "2026-11-22T15:00:00Z",
      by: "Pat Ficticia",
      note: "Llegó tarde",
    },
  ],
};
const guests = {
  participants: [
    {
      ...attendee,
      id: uuid(6),
      blockKey: uuid(4),
      kind: "person",
      name: "Lectura invitada",
    },
    {
      ...attendee,
      id: uuid(5),
      blockKey: uuid(4),
      kind: "group",
      name: "Coro visitante",
    },
  ],
  guests: [
    {
      ...attendee,
      id: uuid(9),
      blockKey: uuid(4),
      kind: "guest",
      name: "Invitado visitante",
    },
  ],
};
const table = (data: unknown) => {
  const chain = {
    select: () => chain,
    eq: () => chain,
    order: () => chain,
    in: () => chain,
    then: (resolve: (data: unknown) => unknown) =>
      Promise.resolve(ok(data)).then(resolve),
  };
  return chain;
};
const replies =
  (over: Record<string, unknown> = {}) =>
  (name: string) =>
    Promise.resolve(
      name in over
        ? over[name]
        : ((
            {
              meeting_summary: ok(summary),
              get_live_snapshot: ok(live),
              list_team_notes: ok([
                note(5, id),
                note(6, other),
                note(7, id, { archived: true }),
                note(8, null),
              ]),
              participation_leads: ok([]),
              list_participation: ok([attendee]),
              list_non_team_participation: ok(guests),
              get_meeting_staffing: ok({
                meetingId: id,
                teams: [
                  {
                    ...music,
                    positions: [
                      {
                        id: uuid(8),
                        role: "Piano",
                        priority: "required",
                        assignment: null,
                      },
                    ],
                  },
                ],
              }),
              list_area_prep: ok({
                tasks: [
                  {
                    id: uuid(8),
                    title: "Revisar atril",
                    required: true,
                    done: true,
                    assignees: [{ responsible: true }],
                  },
                ],
              }),
              list_meeting_observations: ok([
                {
                  id: uuid(7),
                  body: "La observación se lee acá",
                  author: "Fabi",
                  blockKey: "Canto",
                  createdAt: "2026-11-22T13:00:00Z",
                },
              ]),
              has_permission: ok(false),
            } as Record<string, unknown>
          )[name] ?? forbidden),
    );
const page = async () =>
  renderToStaticMarkup(await Cierre({ params: Promise.resolve({ id }) }));
beforeEach(() => {
  vi.resetAllMocks();
  m.nav.mockResolvedValue(loaded(nav));
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc, from: m.from },
  });
  m.from.mockImplementation((name: string) =>
    table(name === "teams" ? [music, sound] : []),
  );
  m.rpc.mockImplementation(replies());
});

it("a finished meeting opens with the recap: real time, activities, what ran over and the open notes", async () => {
  const html = await page();
  expect(html).toContain("Domingo 22 · Reunión dominical");
  expect(html).toContain("1 h 15");
  expect(html).toContain("duración real · plan 15 min");
  expect(html).toContain("1/1");
  expect(html).toContain("Se pasó de tiempo");
  expect(html).toContain("Alabanza");
  expect(html).toContain("+6 min");
  expect(html).toContain("Para la próxima reunión");
  // Only the open notes of this meeting.
  expect(html).toContain("Revisar el micrófono 5");
  expect(html).not.toContain("Revisar el micrófono 6");
  expect(html).not.toContain("Revisar el micrófono 7");
  expect(html).not.toContain("Revisar el micrófono 8");
  // Without names there is no «Servidores» tile.
  expect(html).not.toContain("Servidores");
  expect(html).not.toContain(`/cronograma/${id}/participacion`);
});

it("unifica las lecturas de Coordinación en el orden decidido y no enlaza las rutas anteriores", async () => {
  const html = await page();
  const order = [
    "duración real",
    ">Participación<",
    ">Música<",
    ">Invitados<",
    "Observaciones recibidas",
    "Cómo funciona",
  ];
  const offsets = order.map((heading) => html.indexOf(heading));
  expect(offsets[0]).toBeGreaterThan(0);
  for (let i = 1; i < offsets.length; i++)
    expect(offsets[i]).toBeGreaterThan(offsets[i - 1]);
  expect(html).toContain("1 puesto quedó sin cubrir");
  expect(html).toContain("Revisar atril");
  // A finished meeting has nothing left to attend to nor a live to open.
  expect(html).not.toContain("Necesitan atención");
  expect(html).not.toContain(">En vivo<");
  expect(html).toContain("Coro visitante");
  expect(html).toContain("Invitado visitante");
  expect(html).toContain("Lectura invitada");
  expect(html).toContain("La observación se lee acá");
  expect(html).not.toContain('name="body"');
  expect(html).not.toContain("Feedback del equipo");
  expect(m.rpc.mock.calls.map(([name]) => name)).not.toContain(
    "admin_meeting_feedback",
  );
  for (const old of [
    "/resumen",
    "/participacion",
    "/observacion",
    "/feedback/admin",
  ])
    expect(html).not.toContain(old);
});

it("Admin lee como última sección las respuestas identificadas de esta reunión", async () => {
  m.from.mockImplementation((name: string) =>
    table(
      name === "teams"
        ? [music]
        : name === "people"
          ? [
              {
                id: attendee.personId,
                first_name: "Ana",
                last_name: "Ficticia",
              },
            ]
          : [],
    ),
  );
  m.rpc.mockImplementation(
    replies({
      has_permission: ok(true),
      admin_meeting_feedback: ok([
        {
          requestId: uuid(4),
          personId: attendee.personId,
          userId: uuid(2),
          submittedAt: "2026-11-22T15:00:00Z",
          category: "all_good",
          comment: "Comentario privado",
        },
        {
          requestId: uuid(8),
          personId: null,
          userId: null,
          submittedAt: null,
          category: null,
          comment: null,
        },
      ]),
    }),
  );
  const html = await page();
  expect(html.indexOf("Feedback del equipo")).toBeGreaterThan(
    html.indexOf("Observaciones recibidas"),
  );
  for (const text of [
    "Ana Ficticia",
    "1 respuesta de 2 solicitudes",
    "Todo bien: 1",
    "Comentario privado",
    "Sin responder (1):",
  ])
    expect(html).toContain(text);
  expect(m.rpc).toHaveBeenCalledWith("admin_meeting_feedback", {
    p_org: "org",
    p_meeting: id,
  });
  const feedback = html.slice(html.indexOf("Feedback del equipo"));
  expect(feedback).not.toContain("<form");
  expect(feedback).not.toContain("Respuestas identificadas");
});

it("si falla la lectura del recap, quien no planifica ve «No se pudo cargar el resumen del equipo»", async () => {
  m.nav.mockResolvedValue(loaded({ ...nav, canPlan: false }));
  m.rpc.mockImplementation(
    replies({
      meeting_summary: { data: null, error: { message: "timeout" } },
    }),
  );
  const html = await page();
  expect(html).toContain("No se pudo cargar el resumen del equipo");
  expect(html).not.toContain("Recap de tu equipo");
});

it("sin permiso para el resumen no se dibuja ningún error", async () => {
  m.nav.mockResolvedValue(loaded({ ...nav, canPlan: false }));
  m.rpc.mockImplementation(replies({ meeting_summary: forbidden }));
  expect(await page()).not.toContain("No se pudo cargar el resumen");
});

it("el Responsable ve solo el recap y la asistencia autorizados, aun sin los campos globales", async () => {
  m.nav.mockResolvedValue(loaded({ ...nav, canPlan: false }));
  m.rpc.mockImplementation(
    replies({
      meeting_summary: ok({ ...summary, scope: "team", teamIds: [music.id] }),
    }),
  );
  const html = await page();
  for (const text of [
    "Recap de tu equipo",
    "2 de 5 puestos confirmados",
    "1 de 1 tareas necesarias hechas",
    "Ana de Música",
    "Participación parcial",
    "Llegó tarde",
    "Historial",
  ])
    expect(html.replace(/<!--.*?-->/g, "")).toContain(text);
  for (const text of [
    "duración real",
    "Actividades",
    "Se pasó de tiempo",
    "Revisar el micrófono",
    "Observaciones recibidas",
    "Coro visitante",
    "Feedback del equipo",
    "Sonido",
    "Piano",
    "Revisar atril",
  ])
    expect(html).not.toContain(text);
  expect(
    m.rpc.mock.calls.filter(([name]) => name === "list_participation"),
  ).toEqual([["list_participation", { p_meeting: id, p_team: music.id }]]);
  expect(m.rpc.mock.calls.map(([name]) => name)).not.toEqual(
    expect.arrayContaining(["get_live_snapshot"]),
  );
});

it("Forbidden no es un error ni una asistencia vacía, y no habilita escrituras", async () => {
  m.rpc.mockImplementation((name: string, args: { p_team?: string }) =>
    name === "list_participation"
      ? Promise.resolve(
          args.p_team === music.id
            ? ok([attendee])
            : {
                ...forbidden,
                data: [{ ...attendee, name: "Asistencia ajena" }],
              },
        )
      : replies({
          list_non_team_participation: { ...forbidden, data: guests },
        })(name),
  );
  const html = await page();
  expect(html).toContain("Ana de Música");
  expect(html.match(/<form\b/g)).toHaveLength(1);
  for (const text of [
    "Asistencia ajena",
    "Coro visitante",
    "Invitado visitante",
    "nadie asistió",
    "No se pudo cargar",
    "Forbidden",
  ])
    expect(html).not.toContain(text);
});

it("un fallo técnico de asistencia conserva el resto y no habilita el formulario", async () => {
  m.rpc.mockImplementation(
    replies({
      list_participation: forbidden,
      list_non_team_participation: {
        data: guests,
        error: { message: "timeout" },
      },
    }),
  );
  const html = await page();
  expect(html).toContain(
    "No se pudo cargar la participación de participantes e invitados",
  );
  expect(html).toContain("Reintentar");
  expect(html).toContain("Observaciones recibidas");
  expect(html).not.toContain("<form");
  expect(html).not.toContain("Coro visitante");
});

it("conserva las otras secciones cuando la lectura del vivo está denegada", async () => {
  m.rpc.mockImplementation(replies({ get_live_snapshot: forbidden }));
  const html = await page();
  expect(html).not.toContain("duración real");
  expect(html).toContain(">Participación<");
});

it("a meeting that is not over keeps what needs attention and the live state", async () => {
  m.nav.mockResolvedValue(
    loaded({ ...nav, status: "published", liveStarted: true }),
  );
  m.rpc.mockImplementation(
    replies({
      meeting_summary: ok({ ...summary, status: "published", live: "ready" }),
      list_meeting_observations: ok([]),
    }),
  );
  const html = await page();
  expect(html).toContain("Necesitan atención");
  expect(html).toContain(">Por equipo<");
  expect(html).toContain(">En vivo<");
  expect(html).not.toContain("Observaciones recibidas");
  expect(html).not.toContain("<form");
});

it("who plans also gets a way out when a finished meeting left nothing", async () => {
  m.rpc.mockImplementation((name: string) =>
    Promise.resolve(
      name === "meeting_summary"
        ? ok(summary)
        : name === "has_permission"
          ? ok(false)
          : forbidden,
    ),
  );
  expect(await page()).toContain("No hay datos de cierre para mostrar");
});

it("a person with nothing to read gets a way out instead of a bare title", async () => {
  m.nav.mockResolvedValue(loaded({ ...nav, canPlan: false }));
  m.rpc.mockImplementation(() => Promise.resolve(forbidden));
  const html = await page();
  expect(html).toContain("No hay datos de cierre para mostrar");
  expect(html).toContain(`href="/cronograma/${id}/ver"`);
});

it("sin permisos de resumen una cuenta aprobada conserva el recap del vivo al terminar", async () => {
  m.nav.mockResolvedValue(loaded({ ...nav, canPlan: false }));
  m.rpc.mockImplementation(
    replies({
      meeting_summary: forbidden,
      list_participation: forbidden,
      list_non_team_participation: forbidden,
      list_meeting_observations: forbidden,
    }),
  );
  const html = await page();
  expect(html).toContain("duración real");
  expect(html).not.toContain("Necesitan atención");
  expect(html).not.toContain("<form");
});

it("no dibuja el recap ni abre formularios antes de terminar", async () => {
  m.nav.mockResolvedValue(
    loaded({ ...nav, status: "published", liveStarted: true }),
  );
  m.rpc.mockImplementation(
    replies({
      meeting_summary: ok({ ...summary, status: "published", live: "running" }),
    }),
  );
  const html = await page();
  expect(html).not.toContain("duración real");
  expect(html).toContain("Falta consola");
  for (const rpc of [
    "get_live_snapshot",
    "list_participation",
    "list_non_team_participation",
    "admin_meeting_feedback",
  ])
    expect(m.rpc.mock.calls.map(([name]) => name)).not.toContain(rpc);
  expect(html).not.toContain("<form");
});

// Tanda 7 (D1, option A): Cierre exists once the meeting started live or ended.
it("antes de empezar, Cierre dice que no hay nada para cerrar y lleva a Personas", async () => {
  m.nav.mockResolvedValue(
    loaded({ ...nav, status: "published", liveStarted: false }),
  );
  const html = await page();
  expect(html).toContain("Todavía no hay nada para cerrar");
  expect(html).toContain(`href="/cronograma/${id}/personas"`);
  expect(html).toContain("Ir a Personas");
  // None of the three blocks that repeated other screens are drawn.
  for (const repeated of ["Necesitan atención", "Por equipo", "En vivo"])
    expect(html).not.toContain(repeated);
  expect(html).not.toContain("No hay datos de cierre para mostrar");
});
it("una vez que empezó en vivo, Cierre se abre aunque la reunión no haya terminado", async () => {
  m.nav.mockResolvedValue(
    loaded({ ...nav, status: "published", liveStarted: true }),
  );
  expect(await page()).not.toContain("Todavía no hay nada para cerrar");
});
it("una reunión terminada abre Cierre aunque no haya dato de «en vivo»", async () => {
  expect(await page()).not.toContain("Todavía no hay nada para cerrar");
});
