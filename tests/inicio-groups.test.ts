import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  roles: vi.fn(),
  upcoming: [] as unknown[],
  // What the wider read of a team Responsable answers; null: the same list.
  ahead: null as unknown[] | null,
  notifications: 0,
  name: "Ana Pérez" as string | null,
  person: null as string | null,
  live: null as string | null,
  bandeja: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
// The Bandeja's number has its own tests; here nothing waits for an answer.
vi.mock("@/lib/bandeja-load", () => ({ loadBandeja: m.bandeja }));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.roles }));
vi.mock("@/app/auth/actions", () => ({ signOut: vi.fn() }));
// The invitation reads this device's storage on the client: here it is a marker.
vi.mock("@/components/practice/practice-invite", () => ({
  PracticeInvite: () => "[[practice-invite]]",
}));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import Dashboard from "../src/app/(interno)/inicio/page";

const M1 = "66666666-6666-4666-8666-666666666666";
const M2 = "77777777-7777-4777-8777-777777777777";
const T1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const T2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const areaRow = (teamId: string, name: string, over = {}) => ({
  teamId,
  name,
  state: "pending",
  required: 3,
  requiredDone: 0,
  ...over,
});
const upcoming = [
  { id: M1, title: "Reunión dominical", date: "2099-11-01", status: "draft" },
  {
    id: M2,
    title: "Reunión siguiente",
    date: "2099-11-08",
    status: "published",
  },
];
const admin = { admin: true, special: null, areas: [] };
const ROW = (n: number, title: string, date: string) => ({
  assignment_id: `99999999-9999-4999-8999-99999999990${n}`,
  meeting_id: `99999999-9999-4999-8999-99999999991${n}`,
  title,
  starts_at: `${date}T13:30:00Z`,
  ends_at: `${date}T14:30:00Z`,
  team: "Música",
  role: null,
  activity: null,
  status: "pending",
});
// Per-test answers on top of the admin defaults below.
const extra: Record<string, unknown> = {};

beforeEach(() => {
  vi.resetAllMocks();
  m.bandeja.mockResolvedValue({ failed: [] });
  m.upcoming = upcoming;
  m.ahead = null;
  m.notifications = 0;
  m.name = "Ana Pérez";
  m.person = null;
  m.live = null;
  for (const key of Object.keys(extra)) delete extra[key];
  m.roles.mockResolvedValue(admin);
  m.rpc.mockImplementation(async (name: string) => {
    if (name in extra) return { data: extra[name], error: null };
    if (name === "area_overview")
      return {
        data: [
          areaRow(T1, "Anfitriones"),
          areaRow(T2, "Música", { state: "ready", requiredDone: 3 }),
        ],
        error: null,
      };
    if (name === "my_assignment_calendar") return { data: [], error: null };
    if (name === "my_welcome") return { data: null, error: null };
    if (name === "onboarding_counts") return { data: null, error: null };
    return { data: true, error: null };
  });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "user", email: "qa@cronounidos.invalid" },
    client: {
      rpc: (name: string, args: unknown) => m.rpc(name, args),
      from: (table: string) => {
        if (table === "personal_notifications")
          return {
            select: () => ({
              is: () =>
                Promise.resolve({ error: null, count: m.notifications }),
            }),
          };
        if (table === "meeting_live_state")
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: () =>
                  Promise.resolve({
                    data: m.live ? { status: m.live } : null,
                    error: null,
                  }),
              }),
            }),
          };
        if (table === "profiles")
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: () =>
                  Promise.resolve({
                    data:
                      m.name === null
                        ? null
                        : { display_name: m.name, person_id: m.person },
                    error: null,
                  }),
              }),
            }),
          };
        const chain = {
          maybeSingle: () => Promise.resolve({ data: null, error: null }),
          select: () => chain,
          eq: () => chain,
          gte: () => chain,
          lte: () => chain,
          in: () => chain,
          order: () => chain,
          limit: (n: number) =>
            Promise.resolve({
              data: n > 4 && m.ahead ? m.ahead : m.upcoming,
              error: null,
            }),
        };
        return chain;
      },
    },
  });
});
const render = async () => renderToStaticMarkup(await Dashboard({}));
const renderAll = async () =>
  renderToStaticMarkup(
    await Dashboard({ searchParams: Promise.resolve({ pendientes: "1" }) }),
  );
const plain = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

const section = (html: string, title: string, next?: string) => {
  const from = html.indexOf(`>${title}`);
  const to = next ? html.indexOf(`>${next}`, from) : -1;
  return html.slice(from, to === -1 ? undefined : to);
};
const OFFER = {
  id: "88888888-8888-4888-8888-888888888881",
  team_id: T1,
  team: "Multimedia",
  level: "collaborator",
  expires_at: "2099-12-01T00:00:00Z",
  invited_by: null,
};
const INVITE = {
  invitation_id: "88888888-8888-4888-8888-888888888882",
  title: "Ensayo general",
  date: "2099-11-03",
  start_local_time: "20:00:00",
  owner_team_name: "Música",
  team_name: "Multimedia",
};
const TASK = {
  taskId: "33333333-3333-4333-8333-333333333333",
  title: "Armar letra de cierre",
  required: true,
  dueDate: "2099-11-21",
  overdue: false,
  meetingId: M1,
  meetingTitle: "Reunión dominical",
  meetingDate: "2099-11-01",
  teamId: T1,
  teamName: "Música",
};

it("Ahora · live: the meeting in progress wins over an answer that is asked", async () => {
  m.live = "running";
  extra.my_invitation_offers = [OFFER];
  const html = await render();
  const ahora = section(html, "Ahora", "Para hacer");
  expect(ahora).toContain("Reunión en curso");
  expect(ahora).toContain("Abrir en vivo");
  expect(html).not.toContain("Te piden una respuesta");
});

it("Para hacer · answer: for Admin, invitations are one card with inline answers", async () => {
  extra.my_invitation_offers = [OFFER];
  extra.my_rehearsal_invitations = [INVITE];
  m.bandeja.mockResolvedValue({
    failed: [],
    offers: [{ id: "o" }],
    rehearsals: [{ invitation_id: "r", date: "2099-11-01" }],
  });
  const html = await render();
  const ahora = section(html, "Para hacer", "Próximas");
  expect(ahora).toContain("Te piden una respuesta");
  expect(plain(ahora)).toContain("2 invitaciones");
  // Their own actions are still there, answered in place.
  expect(ahora).toContain("Tenés una invitación");
  expect(ahora).toContain("Invitación a ensayo");
  expect(ahora.match(/>Aceptar</g)).toHaveLength(2);
  expect(ahora.match(/>Rechazar</g)).toHaveLength(2);
  expect(plain(ahora)).toContain("Para hacer · 2");
  // The meeting being prepared still gives way to what asks for an answer.
  expect(ahora).not.toContain("Completar equipos pendientes");
  expect(html).not.toContain("Estás al día");
});

it("Ahora · Responsable va a responder lo suyo antes de completar los puestos de esa reunión", async () => {
  m.person = T2;
  m.upcoming = [{ ...upcoming[0], status: "published" }, upcoming[1]];
  m.roles.mockResolvedValue({
    admin: false,
    special: null,
    areas: [{ teamId: T1, name: "Música", level: "responsible" }],
  });
  extra.has_permission = false;
  extra.can_edit_meetings = false;
  const own = {
    ...ROW(1, upcoming[0].title, upcoming[0].date),
    meeting_id: M1,
  };
  const later = ROW(2, "Otro encuentro", "2099-11-25");
  extra.my_assignment_calendar = [later, own];
  extra.coverage_matrix = [
    {
      meetingId: M1,
      teamId: T1,
      teamName: "Música",
      roleId: T2,
      roleName: "Guitarra",
      priority: "required",
      status: "pending",
    },
  ];
  extra.get_meeting_confirmations = {
    meetingId: M1,
    title: upcoming[0].title,
    date: upcoming[0].date,
    assignments: [
      {
        id: own.assignment_id,
        status: "pending",
        respondedAt: null,
        personId: T2,
        personName: "Ana Pérez",
        teamName: "Música",
        roleName: "Guitarra",
        activity: "Puesto de la reunión",
        history: [],
      },
    ],
  };
  const html = await render();
  const ahora = section(html, "Ahora", "Para hacer");
  expect(ahora).toContain(`<h2 id="next-step-title">${upcoming[0].title}</h2>`);
  expect(ahora).toContain(">Confirmar</button>");
  expect(ahora).toContain(">No puedo</button>");
  expect(ahora).toContain('name="expected"');
  expect(ahora).not.toMatch(/Completar puestos|Ver respuestas/);
  expect(section(html, "Tus fechas", "Después")).toContain("Otro encuentro");
  expect(section(html, "Para hacer", "Tus fechas")).not.toContain(M1);

  // After answering this meeting, another later assignment doesn't hide the team.
  extra.my_assignment_calendar = [{ ...own, status: "confirmed" }, later];
  const team = section(await render(), "Ahora", "Para hacer");
  // The only post has someone who has not answered: nothing to fill, only to follow.
  expect(team).toContain("Sin responder: Guitarra");
  expect(team).toContain("Ver respuestas");
  expect(team).toContain(`href="/mi-area?area=${T1}&amp;meeting=${M1}"`);
  expect(team).not.toContain("next-step-title");
});

it("Ahora · own assignment goes before a request; the request is answered in the Bandeja, not repeated here", async () => {
  m.person = T2;
  m.upcoming = [{ ...upcoming[0], status: "published" }, upcoming[1]];
  extra.my_assignment_calendar = [
    { ...ROW(1, upcoming[0].title, upcoming[0].date), meeting_id: M1 },
  ];
  extra.my_invitation_offers = [OFFER];
  const html = await render();
  expect(section(html, "Ahora", "Para hacer")).toContain(
    'id="next-step-title"',
  );
  // Dropped on purpose (stage F): the invitation card no longer sits below
  // «Ahora»; the number row of «Para hacer» counts it and the Bandeja answers it.
  expect(html).not.toContain("Tenés una invitación");
  expect(html).not.toContain("Te piden una respuesta");
});

it("several pending teams: the button opens the meeting's Personas, and Inicio has no fold of teams", async () => {
  extra.area_overview = [areaRow(T1, "Anfitriones"), areaRow(T2, "Música")];
  const html = await render();
  // The list of teams with their state and posts is the meeting's «Personas».
  expect(html).toContain(`href="/cronograma/${M1}/personas"`);
  expect(html).not.toContain("equipos=1");
  expect(html).not.toContain('id="areas-title"');
});

it("Ahora · preparing: the meeting with its progress, the pending areas and no «Para atender»", async () => {
  extra.meeting_summary = {
    attention: [{ kind: "required", label: "Falta algo" }],
  };
  const html = await render();
  const ahora = section(html, "Ahora", "Para hacer");
  expect(plain(ahora)).toContain("Equipos listos 1 de 2");
  expect(ahora).toContain("Completar equipos pendientes");
  expect(html).not.toContain("Para atender");
  expect(html.indexOf("Ahora")).toBeLessThan(html.indexOf("Para hacer"));
  expect(html.indexOf("Para hacer")).toBeLessThan(html.indexOf("fechas-title"));
});

it("the welcome goes on top, before «Ahora», and «Primeros pasos» stays below", async () => {
  m.upcoming = [];
  m.roles.mockResolvedValue({ admin: true, special: null, areas: [] });
  extra.has_permission = false;
  extra.can_edit_meetings = false;
  extra.my_open_tasks = [TASK]; // something to do: not «al día»
  extra.my_welcome = {
    seen: false,
    special: "admin",
    areas: [{ team: "Multimedia", level: "collaborator" }],
    next: null,
  };
  const html = await render();
  expect(html).toContain("Entrás como Admin e Integrante de Multimedia.");
  expect(html.indexOf("¿Te muestro lo principal?")).toBeLessThan(
    html.indexOf("Para hacer"),
  );
  expect(section(html, "Después")).toContain("Primeros pasos");
  expect(html).not.toContain("Estás al día");
  // Answered, or without a team that explains the menu, it is not offered.
  const summary = extra.my_welcome as object;
  extra.my_welcome = { ...summary, seen: true };
  expect(await render()).not.toContain("¿Te muestro lo principal?");
  extra.my_welcome = summary;
  m.roles.mockResolvedValue({ admin: false, special: null, areas: [] });
  expect(await render()).not.toContain("¿Te muestro lo principal?");
});

it("Ahora · «Estás al día» when nothing asks for anything", async () => {
  m.upcoming = [];
  m.person = T2; // already linked: «Primeros pasos» has nothing left
  m.roles.mockResolvedValue({ admin: false, special: null, areas: [] });
  extra.has_permission = false;
  extra.can_edit_meetings = false;
  const html = await render();
  const ahora = section(html, "Ahora");
  expect(ahora).toContain("Estás al día");
  expect(ahora).toContain('href="/cronograma"');
  expect(plain(html)).not.toContain("Nada pendiente");
  expect(html).not.toContain("Para hacer");
  expect(html).not.toContain("Después");
  expect(html).not.toContain("No tenés nada para responder");
});

it("Para hacer: for Admin, at most 5 rows outside the Bandeja's number and a link to the full list", async () => {
  extra.meeting_summary = {
    attention: [1, 2, 3, 4, 5, 6].map((n) => ({
      kind: "required",
      label: `Falta puesto ${n}`,
    })),
  };
  const html = await render();
  const forYouHtml = section(html, "Para hacer", "Próximas");
  // None of these is in the Bandeja: the title carries no number.
  expect(forYouHtml).not.toContain("inicio-count");
  expect(plain(forYouHtml)).not.toContain("Para hacer ·");
  expect(forYouHtml.match(/class="tap-row"/g)).toHaveLength(5);
  expect(forYouHtml).toContain("Falta puesto 5");
  expect(forYouHtml).not.toContain("Falta puesto 6");
  expect(plain(forYouHtml)).toContain("Ver todos los pendientes");
  expect(forYouHtml).toContain('href="/inicio?pendientes=1"');
});

it("la lista de pendientes trae todo lo de «Para hacer», sin el tope de 5", async () => {
  extra.meeting_summary = {
    attention: [1, 2, 3, 4, 5, 6].map((n) => ({
      kind: "required",
      label: `Falta puesto ${n}`,
    })),
  };
  const html = await renderAll();
  // For Admin the only number is the Bandeja's: this list carries none.
  expect(html).not.toContain("inicio-count");
  expect(html.match(/class="tap-row"/g)).toHaveLength(6);
  expect(html).toContain("Falta puesto 6");
  expect(html).toContain('href="/inicio"');
  expect(html).not.toContain("Después");
});

it("Para hacer: five or fewer show no «Ver los N pendientes» link", async () => {
  extra.meeting_summary = {
    attention: [{ kind: "required", label: "Falta uno" }],
  };
  const html = await render();
  const forYouHtml = section(html, "Para hacer", "Después");
  expect(forYouHtml).toContain("Falta uno");
  expect(plain(forYouHtml)).not.toMatch(/Ver (los|todos)/);
});

it("Para hacer: assignments and tasks that wait for this person are pendientes too", async () => {
  m.upcoming = [upcoming[0]];
  extra.my_assignment_calendar = [ROW(1, "Ensayo general", "2099-11-25")];
  extra.my_open_tasks = [TASK];
  const html = await render();
  const forYouHtml = section(html, "Para hacer", "Después");
  expect(plain(forYouHtml)).toContain("Ensayo general");
  expect(plain(forYouHtml)).toContain("Armar letra de cierre · vence");
  expect(forYouHtml).toContain(`/bandeja?tab=responder&amp;meeting=`);
  expect(forYouHtml).toContain(`href="/mi-area?area=${T1}&amp;meeting=${M1}"`);
});

it("Tareas y fechas: the task is a row of «Para hacer», the assignment one of «Tus fechas»; no fold of tasks or teams", async () => {
  extra.my_assignment_calendar = [ROW(1, "Ensayo general", "2099-11-25")];
  extra.my_open_tasks = [TASK];
  const html = await render();
  const todo = section(html, "Para hacer", "Tus fechas");
  expect(todo).toContain("Armar letra de cierre");
  // The whole row opens the task.
  expect(todo).toContain(`href="/mi-area?area=${T1}&amp;meeting=${M1}"`);
  expect(html).not.toContain("Tus tareas ·");
  expect(html).not.toContain('id="areas-title"');
  expect(html).not.toContain("Anfitriones · 0/3");
  expect(html).not.toContain("<details open");
  const dates = section(html, "Tus fechas");
  expect(dates).toContain(
    'href="/bandeja?tab=responder&amp;meeting=99999999-9999-4999-8999-999999999911"',
  );
  expect(dates).toContain("Agregar a mi calendario");
  // With a date of their own, the meetings without a post are not repeated.
  expect(html).not.toContain("Reunión siguiente");
});

it("Después: «Primeros pasos» says «Ocultar» and keeps its steps", async () => {
  m.roles.mockResolvedValue({ admin: false, special: null, areas: [] });
  extra.has_permission = false;
  extra.can_edit_meetings = false;
  extra.my_assignment_calendar = [ROW(1, "Ensayo general", "2099-11-25")];
  const html = await render();
  const steps = section(html, "Primeros pasos");
  expect(steps).toContain("setup-steps");
  expect(steps).toContain(">Ocultar<");
  expect(html).not.toContain("Descartar");
});

it("the old filler lines are gone", async () => {
  const text = plain(await render());
  for (const filler of [
    "Tu próximo paso",
    "Publicala cuando esté lista",
    "¿Podés confirmar tu participación?",
    "Mirá el cronograma",
  ])
    expect(text).not.toContain(filler);
});

it("shows «Crear reunión» to whoever can edit meetings or administer, and only to them", async () => {
  const link = 'href="/cronograma/nueva?volver=inicio"';
  extra.has_permission = false;
  extra.can_edit_meetings = false;
  expect(await render()).not.toContain(link);
  extra.can_edit_meetings = true;
  const editor = await render();
  expect(editor).toContain(link);
  expect(plain(editor)).toContain("Crear reunión");
  extra.can_edit_meetings = false;
  extra.has_permission = true;
  expect(await render()).toContain(link);
});

it("a failed read of my tasks or my feedback is said, never «Estás al día»", async () => {
  const base = m.rpc.getMockImplementation()!;
  m.upcoming = [];
  m.rpc.mockImplementation(async (name: string) =>
    name === "my_open_tasks"
      ? { data: null, error: { message: "down" } }
      : base(name),
  );
  const html = await render();
  expect(plain(html)).toContain("No pudimos leer tus tareas");
  expect(html).not.toContain("Estás al día");
});

it("En vivo: whoever does not edit gets a direct link to follow it", async () => {
  m.live = "running";
  m.upcoming = [{ ...upcoming[0], status: "published" }];
  extra.can_edit_meetings = false;
  extra.has_permission = false;
  const html = await render();
  expect(html).toContain(`href="/cronograma/${M1}/en-vivo"`);
  expect(plain(html)).toContain("Ver en vivo");
});

// Visual improvements E3 (option 1, approved 07/12/2026).
describe("E3 · option 1 on Inicio", () => {
  const member = () => {
    m.roles.mockResolvedValue({ admin: false, special: null, areas: [] });
    extra.has_permission = false;
    extra.can_edit_meetings = false;
  };
  it("with nothing pending, the card shows your next confirmed meeting and opens it", async () => {
    m.upcoming = [];
    member();
    extra.my_assignment_calendar = [
      { ...ROW(1, "Ensayo general", "2099-11-25"), status: "confirmed" },
    ];
    const html = await render();
    expect(html).not.toContain("Estás al día");
    expect(html).toContain('<h2 id="next-step-title">Ensayo general</h2>');
    expect(html).toMatch(
      /href="\/cronograma\/99999999-9999-4999-8999-999999999911\/ver\?volver=inicio"[^>]*>Ver programa/,
    );
    // Shown once: not repeated in «Tus próximas fechas».
    expect(html.match(/Ensayo general/g)).toHaveLength(1);
  });
  // Owner, 07/12/2026: «Sí, siempre» — the card shows even with «Para hacer» full.
  it("with «Para hacer» full, the card still shows your next confirmed meeting", async () => {
    m.upcoming = [];
    member();
    extra.my_open_tasks = [TASK];
    extra.my_assignment_calendar = [
      { ...ROW(1, "Ensayo general", "2099-11-25"), status: "confirmed" },
    ];
    const html = await render();
    expect(html).toContain('<h2 id="next-step-title">Ensayo general</h2>');
    expect(html).toMatch(
      /href="\/cronograma\/99999999-9999-4999-8999-999999999911\/ver\?volver=inicio"[^>]*>Ver programa/,
    );
    expect(plain(section(html, "Para hacer"))).toContain(
      "Armar letra de cierre",
    );
    expect(html).not.toContain("Estás al día");
  });
  it("«Próximas» lists five and «Ver las N» opens the whole schedule", async () => {
    member();
    m.upcoming = [1, 2, 3, 4, 5, 6, 7].map((n) => ({
      id: `7777777${n}-7777-4777-8777-777777777777`,
      title: `Reunión ${n}`,
      date: `2099-11-0${n}`,
      status: "published",
    }));
    const html = await render();
    const next = section(html, "Próximas");
    expect(next.match(/class="tap-row"/g)).toHaveLength(5);
    expect(next).toMatch(/href="\/cronograma"[^>]*>Ver las 7/);
  });
  it("what others ask is not a card of Inicio any more: the Bandeja's number row counts it", async () => {
    m.person = T2;
    m.upcoming = [{ ...upcoming[0], status: "published" }, upcoming[1]];
    extra.my_assignment_calendar = [
      { ...ROW(1, upcoming[0].title, upcoming[0].date), meeting_id: M1 },
    ];
    extra.my_invitation_offers = [OFFER];
    const html = await render();
    expect(html).not.toContain("También te piden");
    expect(html).not.toContain("Te piden una respuesta");
    expect(html).not.toContain("Tenés una invitación");
  });
});

it("«Ya no puedo» on the confirmed next meeting, and the line after using it", async () => {
  m.person = T2;
  m.upcoming = [];
  m.roles.mockResolvedValue({ admin: false, special: null, areas: [] });
  extra.has_permission = false;
  extra.can_edit_meetings = false;
  const own = { ...ROW(1, "Culto", "2099-11-01"), meeting_id: M1 };
  extra.my_assignment_calendar = [{ ...own, status: "confirmed" }];
  const rows = (status: string) => ({
    meetingId: M1,
    title: "Culto",
    date: "2099-11-01",
    assignments: [
      {
        id: own.assignment_id,
        status,
        respondedAt: null,
        personId: T2,
        personName: "Ana Pérez",
        teamName: "Música",
        roleName: null,
        activity: "Puesto de la reunión",
        history: [],
      },
    ],
  });
  extra.get_meeting_confirmations = rows("confirmed");
  const html = await render();
  expect(html).toContain(">Ya no puedo</button>");
  expect(html).toContain('name="volver" value="inicio"');
  // Just confirmed: no line, even when the card moved on to another meeting.
  const answered = async () =>
    renderToStaticMarkup(
      await Dashboard({ searchParams: Promise.resolve({ respondido: M1 }) }),
    );
  const confirmed = await answered();
  expect(confirmed).not.toContain("Confirmaste · Culto");
  expect(confirmed).toContain("Confirmado");
  extra.my_assignment_calendar = [
    { ...own, status: "confirmed" },
    ROW(2, "Ensayo", "2099-11-02"),
  ];
  expect(await answered()).not.toContain("Confirmaste · Culto");
  // Declined meetings leave the calendar: the saved rows say what happened.
  extra.my_assignment_calendar = [];
  extra.get_meeting_confirmations = rows("unavailable");
  const after = renderToStaticMarkup(
    await Dashboard({
      searchParams: Promise.resolve({ respondido: M1 }),
    }),
  );
  expect(after).toContain("Avisaste que no podés · Culto");
});

it("«Falta para el …»: cada cosa con su enlace, en lugar de los asuntos sueltos", async () => {
  extra.meeting_summary = {
    attention: [{ kind: "required", label: "Asunto suelto" }],
  };
  extra.get_meeting_staffing = {
    meetingId: M1,
    title: "Reunión dominical",
    version: 1,
    closed: false,
    teams: [
      {
        id: T1,
        name: "Música",
        configure: false,
        roles: [],
        people: [],
        positions: [
          {
            id: T2,
            role: "Voz",
            priority: "required",
            index: 1,
            assignment: null,
            history: [],
          },
        ],
      },
    ],
  };
  const access = await m.access();
  const from = access.client.from;
  access.client.from = (table: string) => {
    const empty = {
      select: () => empty,
      eq: () => empty,
      then: (done: (v: unknown) => unknown) => done({ data: [], error: null }),
    };
    return table === "area_tasks" || table === "teams" ? empty : from(table);
  };
  const html = await render();
  // The posts are rows of «Para hacer», each with its meeting's day.
  expect(plain(section(html, "Para hacer", "Tus fechas"))).toMatch(
    /Voz sin asignar Música · \S+/,
  );
  expect(plain(html)).not.toContain("Falta para el");
  expect(html).toContain(
    `/cronograma/${M1}/personas?estado=vacant&amp;volver=inicio#puesto-${T2}`,
  );
  expect(html).not.toContain("Asunto suelto");
});

it("si los puestos no se pueden leer, quedan los asuntos como antes", async () => {
  extra.meeting_summary = {
    attention: [{ kind: "required", label: "Asunto suelto" }],
  };
  const html = await render();
  expect(html).toContain("Asunto suelto");
  expect(plain(html)).not.toContain("Falta para el");
});

describe("Plan UI/UX, tanda 7: una reunión, un lugar", () => {
  const dateless = (html: string) => plain(html);
  it("«Para hacer» no repite las asignaciones que ya están en «Tus próximas fechas»", async () => {
    m.upcoming = [upcoming[0]];
    extra.my_assignment_calendar = [ROW(1, "Ensayo general", "2099-11-25")];
    extra.my_open_tasks = [TASK];
    const html = await render();
    const forYouHtml = section(html, "Para hacer", "Tus fechas");
    expect(dateless(forYouHtml)).toContain("Armar letra de cierre");
    expect(dateless(forYouHtml)).not.toContain("Ensayo general");
    expect(forYouHtml.match(/class="tap-row"/g)).toHaveLength(1);
    // La asignación sigue a un toque en «Tus fechas».
    const dates = section(html, "Tus fechas", "Después");
    expect(dateless(dates)).toContain("Ensayo general");
    expect(dates).toContain("/bandeja?tab=responder&amp;meeting=");
  });
  it("sin otros pendientes, «Para hacer» no se dibuja por una asignación ya listada", async () => {
    m.upcoming = [upcoming[0]];
    extra.my_assignment_calendar = [ROW(1, "Ensayo general", "2099-11-25")];
    const html = await render();
    expect(html).not.toContain('id="para-vos-title"');
    expect(dateless(section(html, "Tus fechas", "Después"))).toContain(
      "Ensayo general",
    );
  });
  it("la lista completa de pendientes sigue trayendo las asignaciones", async () => {
    m.upcoming = [upcoming[0]];
    extra.my_assignment_calendar = [ROW(1, "Ensayo general", "2099-11-25")];
    expect(dateless(await renderAll())).toContain("Ensayo general");
  });
  it("con un puesto propio, «Tus fechas» lista solo lo suyo; sin puestos, las próximas reuniones", async () => {
    m.upcoming = [
      upcoming[0],
      upcoming[1],
      {
        id: "55555555-5555-4555-8555-555555555555",
        title: "Reunión sin puesto",
        date: "2099-11-15",
        status: "published",
      },
    ];
    extra.my_assignment_calendar = [
      { ...ROW(1, upcoming[1].title, upcoming[1].date), meeting_id: M2 },
    ];
    const html = await render();
    const dates = dateless(section(html, "Tus fechas", "Después"));
    expect(dates).toContain("Reunión siguiente");
    expect(dates).not.toContain("Reunión sin puesto");
    extra.my_assignment_calendar = [];
    const none = dateless(section(await render(), "Próximas", "Después"));
    expect(none).toContain("Reunión sin puesto");
    expect(none).toContain("Reunión siguiente");
  });
  it("«Próximas» no dice «Publicado» en cada fila: solo marca el borrador", async () => {
    m.upcoming = [1, 2, 3].map((n) => ({
      id: `7777777${n}-7777-4777-8777-777777777777`,
      title: `Reunión ${n}`,
      date: `2099-11-0${n}`,
      status: n === 3 ? "draft" : "published",
    }));
    const next = section(await render(), "Próximas");
    expect(next).not.toContain("Publicado");
    expect(next).toContain("Borrador");
  });
  it("la tarea de «Para hacer» lleva el vencimiento en fecha corta, como el resto de las listas", async () => {
    m.upcoming = [upcoming[0]];
    extra.my_open_tasks = [{ ...TASK, dueDate: "2099-11-21" }];
    const forYouHtml = plain(section(await render(), "Para hacer", "Después"));
    expect(forYouHtml).toContain("Armar letra de cierre · vence sáb 21 nov");
    expect(forYouHtml).not.toMatch(/de noviembre de 2099/);
  });
  it("«Probar con una reunión de ejemplo» solo se ofrece sin reuniones", async () => {
    m.upcoming = [];
    expect(await render()).toContain("[[practice-invite]]");
    m.upcoming = [upcoming[0]];
    expect(await render()).not.toContain("[[practice-invite]]");
  });
});

it("Ahora · Responsable: a vacancy after the four nearest meetings goes before a draft further on", async () => {
  m.person = T2;
  m.roles.mockResolvedValue({
    admin: false,
    special: null,
    areas: [{ teamId: T1, name: "Música", level: "responsible" }],
  });
  const meeting = (n: number, date: string, title: string) => ({
    id: `66666666-6666-4666-8666-66666666666${n}`,
    title,
    date,
    status: "published",
  });
  m.upcoming = [1, 2, 3, 4].map((n) =>
    meeting(n, `2099-11-0${n}`, `Cercana ${n}`),
  );
  m.ahead = [...m.upcoming, meeting(5, "2099-11-12", "Ensayo con baja")];
  const post = (n: number, status: string | null) => ({
    meetingId: `66666666-6666-4666-8666-66666666666${n}`,
    teamId: T1,
    teamName: "Música",
    roleId: T2,
    roleName: "Guitarra",
    priority: "required",
    status,
  });
  extra.coverage_matrix = [post(1, "pending"), post(5, "unavailable")];
  extra.can_edit_meetings = false;
  extra.list_my_open_posts = [
    {
      meetingId: M2,
      title: "Borrador lejano",
      date: "2099-12-20",
      teamId: T1,
      teamName: "Música",
      positionId: T2,
      role: "Batería",
      requestedBy: null,
    },
  ];
  const ahora = section(await render(), "Ahora", "Para hacer");
  expect(ahora).toContain("Ensayo con baja");
  expect(ahora).not.toContain("Borrador lejano");
});
