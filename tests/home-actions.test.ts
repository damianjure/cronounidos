import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  upcoming: vi.fn(),
  mine: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/app/auth/actions", () => ({ signOut: vi.fn() }));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import Dashboard from "../src/app/(interno)/inicio/page";
beforeEach(() => {
  vi.resetAllMocks();
  m.upcoming.mockResolvedValue({ data: [], error: null });
  m.mine.mockResolvedValue({ data: [], error: null });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "user", email: "qa@cronounidos.invalid" },
    client: {
      rpc: (name: string, args: unknown) =>
        name === "my_assignment_calendar"
          ? m.mine(name, args)
          : m.rpc(name, args),
      from: (table: string) => {
        if (table === "personal_notifications")
          return {
            select: () => ({
              is: () => Promise.resolve({ error: null, count: 0 }),
            }),
          };
        if (table === "meeting_live_state")
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: () => Promise.resolve({ data: null, error: null }),
              }),
            }),
          };
        const chain = {
          select: () => chain,
          eq: () => chain,
          gte: () => chain,
          in: () => chain,
          order: () => chain,
          limit: m.upcoming,
          maybeSingle: () => Promise.resolve({ data: null, error: null }),
        };
        return chain;
      },
    },
  });
});
it("planner gets creation CTA only through existing permission RPC", async () => {
  m.rpc.mockResolvedValue({ data: true, error: null });
  const html = renderToStaticMarkup(await Dashboard({}));
  expect(html).toContain("Preparar una reunión");
  expect(html).toContain('href="/cronograma/nueva?volver=inicio"');
  expect(m.rpc).toHaveBeenCalledWith("can_edit_meetings", { p_org: "org" });
  expect(html).not.toContain("base de Crono");
});
it("reader gets consultation and no admin or creation affordance", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  const html = renderToStaticMarkup(await Dashboard({}));
  expect(html).toContain("Ver cronograma");
  expect(html).not.toContain("/cronograma/nueva");
  expect(html).not.toContain("Administrar accesos");
});
it("permission lookup failure is not a false lack-of-permission fallback", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "private db" } });
  const html = renderToStaticMarkup(await Dashboard({}));
  expect(html).toContain("No pudimos verificar tus permisos");
  expect(html).not.toContain("Preparar una reunión");
  expect(html).not.toContain("Ver cronograma</a></button>");
});

it("upcoming authorized list opens consultation without exposing edit", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  m.upcoming.mockResolvedValue({
    data: [
      {
        id: "meeting",
        title: "Encuentro DEMO",
        date: "2026-11-01",
        status: "published",
      },
    ],
    error: null,
  });
  const html = renderToStaticMarkup(await Dashboard({}));
  expect(html).toContain("/cronograma/meeting/ver");
  expect(html).toContain("1 de noviembre");
  expect(m.upcoming).toHaveBeenCalledWith(4);
});

it("account details leave Inicio for «Más»", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  const html = renderToStaticMarkup(await Dashboard({}));
  expect(html).not.toContain("Cerrar sesión");
  expect(html).not.toContain("qa@cronounidos.invalid");
});
const row = (meeting: string, title: string, startsAt: string, n = 1) => ({
  assignment_id: `${meeting.slice(0, -1)}${n}`,
  meeting_id: meeting,
  title,
  starts_at: startsAt,
  ends_at: startsAt,
  team: "Música",
  role: null,
  activity: null,
  status: "pending",
});
it("assignments list only the caller's own meetings, once each, with a link to respond", async () => {
  m.rpc.mockResolvedValue({ data: true, error: null });
  m.mine.mockResolvedValue({
    data: [
      row(
        "22222222-2222-4222-8222-222222222222",
        "Encuentro A",
        "2099-11-01T13:30:00Z",
        1,
      ),
      row(
        "22222222-2222-4222-8222-222222222222",
        "Encuentro A",
        "2099-11-01T13:30:00Z",
        2,
      ),
      row(
        "33333333-3333-4333-8333-333333333333",
        "Encuentro B",
        "2099-11-08T13:30:00Z",
      ),
      row(
        "44444444-4444-4444-8444-444444444444",
        "Encuentro C",
        "2099-11-15T13:30:00Z",
      ),
      row(
        "55555555-5555-4555-8555-555555555555",
        "Encuentro D",
        "2099-11-22T13:30:00Z",
      ),
    ],
    error: null,
  });
  const html = renderToStaticMarkup(await Dashboard({}));
  // Never the meetings an administrator merely can confirm for others.
  expect(m.rpc).not.toHaveBeenCalledWith(
    "confirmation_meetings",
    expect.anything(),
  );
  expect(m.mine).toHaveBeenCalledWith("my_assignment_calendar", undefined);
  // «Tus próximas fechas» keeps every assignment as a whole-row link with its
  // state chip; «Para hacer» only summarizes them.
  const dates = html.slice(
    html.indexOf("Tus próximas fechas"),
    html.indexOf("Después"),
  );
  expect(dates).toContain("Tus próximas fechas");
  expect(dates).toContain(
    'href="/respuestas?tab=confirmar&amp;meeting=22222222-2222-4222-8222-222222222222"',
  );
  expect(dates).toContain("Encuentro A");
  expect(html).not.toContain("Encuentro D");
  expect(dates.match(/class="tap-row"/g)).toHaveLength(3);
});
it("an administrator without own assignments sees none, even with meetings to manage", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "confirmation_meetings"
      ? {
          data: [
            {
              id: "22222222-2222-4222-8222-222222222222",
              title: "Ajena",
              date: "2099-11-01",
            },
          ],
          error: null,
        }
      : { data: true, error: null },
  );
  const html = renderToStaticMarkup(await Dashboard({}));
  expect(html).not.toContain("Ajena");
  expect(html).not.toContain("Agregar a mi calendario");
});
it("without assignments to answer it says so", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  const html = renderToStaticMarkup(await Dashboard({}));
  expect(html).toContain("Estás al día");
  expect(html).toContain("Nada pendiente.");
  expect(html).not.toContain("Para hacer");
});
it("assignment lookup failure is not shown as an empty list", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  m.mine.mockResolvedValue({ data: null, error: { message: "db" } });
  const html = renderToStaticMarkup(await Dashboard({}));
  expect(html).toContain("No pudimos cargar tus asignaciones");
  expect(html).not.toContain("No tenés asignaciones");
});
it("administrators see first-use steps until the organization is set up", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "onboarding_counts"
      ? {
          data: { teams: 1, people: 0, roles: 0, meetings: 0, members: 1 },
          error: null,
        }
      : { data: true, error: null },
  );
  const html = renderToStaticMarkup(await Dashboard({}));
  expect(html).toContain("Primeros pasos");
  // Only what is left is listed; finished steps become a count.
  expect(html).toContain("1 de 5 listos");
  expect(html).not.toContain("Crear los equipos");
  expect(html).toContain('href="/personas?view=personas"');
  m.rpc.mockImplementation(async (name: string) =>
    name === "onboarding_counts"
      ? {
          data: { teams: 1, people: 1, roles: 1, meetings: 1, members: 2 },
          error: null,
        }
      : { data: true, error: null },
  );
  expect(renderToStaticMarkup(await Dashboard({}))).not.toContain(
    "Primeros pasos",
  );
});
it("first-use steps include linking the account while it has no person", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "onboarding_counts"
      ? {
          data: { teams: 1, people: 1, roles: 1, meetings: 1, members: 2 },
          error: null,
        }
      : name === "ensure_my_person"
        ? { data: { linked: false, reason: "ambiguous" }, error: null }
        : { data: true, error: null },
  );
  const html = renderToStaticMarkup(await Dashboard({}));
  expect(html).toContain("Primeros pasos");
  expect(html).toContain("Vincular tu cuenta a tu persona");
  expect(html).toContain('href="/respuestas?tab=disponibilidad"');
  expect(html).toContain("5 de 6 listos");
});
it("non-administrators never see the first-use steps", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  expect(renderToStaticMarkup(await Dashboard({}))).not.toContain(
    "Primeros pasos",
  );
});
it("opens with the next meeting, then what to do, before the long sections", async () => {
  m.rpc.mockResolvedValue({ data: true, error: null });
  m.upcoming.mockResolvedValue({
    data: [
      {
        id: "66666666-6666-4666-8666-666666666666",
        title: "Reunión dominical",
        date: "2099-11-01",
        status: "draft",
      },
      {
        id: "77777777-7777-4777-8777-777777777777",
        title: "Reunión siguiente",
        date: "2099-11-08",
        status: "published",
      },
    ],
    error: null,
  });
  m.mine.mockResolvedValue({
    data: [
      row(
        "22222222-2222-4222-8222-222222222222",
        "Encuentro A",
        "2099-11-01T13:30:00Z",
      ),
    ],
    error: null,
  });
  const html = renderToStaticMarkup(await Dashboard({}));
  const hero = html.indexOf("Próxima reunión");
  expect(hero).toBeGreaterThan(-1);
  expect(html.indexOf("Reunión dominical")).toBeGreaterThan(hero);
  // Who can edit sees the assignments open below, so the same count is not
  // also a «Para atender» row.
  expect(html).not.toContain("Para atender");
  expect(html).not.toContain("1 asignación por responder");
  expect(html.indexOf("Tus próximas fechas")).toBeGreaterThan(hero);
  // A planner opens the meeting in the editor; the hero links there.
  expect(html).toContain(
    'href="/cronograma/66666666-6666-4666-8666-666666666666"',
  );
});

const A = "22222222-2222-4222-8222-222222222222";
const B = "33333333-3333-4333-8333-333333333333";
const C = "44444444-4444-4444-8444-444444444444";
const integrante = (ids: [string, string][], upcomingId?: string) => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  m.mine.mockResolvedValue({
    data: ids.map(([id, title], i) =>
      row(id, title, `2099-11-0${i + 1}T13:30:00Z`),
    ),
    error: null,
  });
  if (upcomingId)
    m.upcoming.mockResolvedValue({
      data: [
        {
          id: upcomingId,
          title: "Encuentro A",
          date: "2099-11-01",
          status: "published",
        },
      ],
      error: null,
    });
};

it("an Integrante sees one assignment once, as the next step, with no list or repeated to-do", async () => {
  integrante([[A, "Encuentro A"]]);
  const html = renderToStaticMarkup(await Dashboard({}));
  expect(html).toContain('<h2 id="next-step-title">Encuentro A</h2>');
  expect(html).toContain(`href="/respuestas?tab=confirmar&amp;meeting=${A}"`);
  // They only open Confirmaciones, so they must not read like the answer.
  expect(html.match(/>Ver y confirmar</g)).toHaveLength(1);
  expect(html.match(/>Ver y avisar que no puedo</g)).toHaveLength(1);
  expect(html).not.toContain(">Confirmar<");
  // Decide first, schedule later (owner, 04/12/2026).
  expect(html).not.toContain("Agregar a mi calendario");
  expect(html).not.toContain("Tus próximas fechas");
  expect(html).not.toContain("Respondé tus asignaciones");
  expect(html).not.toContain("1 asignación por responder");
});

it("with three assignments the first is the step and the other two are «Otras asignaciones»", async () => {
  integrante([
    [A, "Encuentro A"],
    [B, "Encuentro B"],
    [C, "Encuentro C"],
  ]);
  const html = renderToStaticMarkup(await Dashboard({}));
  expect(html).toContain('<h2 id="next-step-title">Encuentro A</h2>');
  // «Para hacer» summarizes the other two; «Tus próximas fechas» lists them.
  const forYou = html.slice(
    html.indexOf("Para hacer"),
    html.indexOf("Después"),
  );
  expect(forYou).toContain("Para hacer<span");
  const dates = html.slice(html.indexOf("Tus próximas fechas"));
  expect(dates.match(/class="tap-row"/g)).toHaveLength(2);
  expect(html.match(/>Ver y confirmar</g)).toHaveLength(1);
  expect(html.match(/Encuentro A/g)).toHaveLength(2); // heading + aria-label
  expect(dates.match(/Encuentro B/g)).toHaveLength(1);
  // Only under the list, never on the card that still waits for an answer.
  expect(html.match(/Agregar a mi calendario/g)).toHaveLength(1);
  expect(dates).toContain("Agregar a mi calendario");
});

it("the big next-meeting card is not repeated when it is the assigned meeting", async () => {
  integrante([[A, "Encuentro A"]], A);
  const same = renderToStaticMarkup(await Dashboard({}));
  expect(same).not.toContain('id="upcoming-title"');
  expect(same).toContain('<h2 id="next-step-title">Encuentro A</h2>');
  integrante([[A, "Encuentro A"]], "55555555-5555-4555-8555-555555555555");
  const other = renderToStaticMarkup(await Dashboard({}));
  // A member not preparing it finds the next meeting under «Próximas».
  expect(other).toMatch(/id="upcoming-title"[^>]*>Próximas<\/h2>/);
});

const MEETING = "22222222-2222-4222-8222-222222222222";
const ME = "55555555-5555-4555-8555-555555555555";
const ASSIGNMENT = "66666666-6666-4666-8666-666666666661";
const snapshot = (personId: string) => ({
  meetingId: MEETING,
  title: "Encuentro A",
  date: "2099-11-01",
  assignments: [
    {
      id: ASSIGNMENT,
      status: "pending",
      respondedAt: null,
      personId,
      personName: "Ana Ficticia",
      teamName: "Música",
      roleName: null,
      activity: "Alabanza",
      history: [],
    },
  ],
});
// Same client as beforeEach, with the profile (person id) and the snapshot.
const withOwnPerson = (snap: unknown, personId: string | null = ME) => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "get_meeting_confirmations"
      ? { data: snap, error: snap ? null : { message: "boom" } }
      : { data: false, error: null },
  );
  const access = {
    state: "approved",
    orgId: "org",
    user: { id: "user", email: "qa@cronounidos.invalid" },
    client: {
      rpc: (name: string, args: unknown) =>
        name === "my_assignment_calendar"
          ? m.mine(name, args)
          : m.rpc(name, args),
      from: (table: string) => {
        const chain: Record<string, unknown> = {
          select: () => chain,
          eq: () => chain,
          is: () => Promise.resolve({ error: null, count: 0 }),
          gte: () => chain,
          in: () => chain,
          order: () => chain,
          limit: m.upcoming,
          maybeSingle: () =>
            Promise.resolve({
              data:
                table === "profiles"
                  ? {
                      display_name: "Ana Ficticia",
                      avatar_path: null,
                      profile_completed_at: "2026-11-01T00:00:00Z",
                      person_id: personId,
                    }
                  : null,
              error: null,
            }),
        };
        return chain;
      },
    },
  };
  m.access.mockResolvedValue(access);
};
it("an Integrante confirms or declines from Inicio without opening Confirmaciones", async () => {
  m.mine.mockResolvedValue({
    data: [row(MEETING, "Encuentro A", "2099-11-01T13:30:00Z")],
    error: null,
  });
  withOwnPerson(snapshot(ME));
  const html = renderToStaticMarkup(await Dashboard({}));
  expect(m.rpc).toHaveBeenCalledWith("get_meeting_confirmations", {
    p_meeting: MEETING,
  });
  expect(html).toContain('name="volver" value="inicio"');
  expect(html).toContain(`name="personId" value="${ME}"`);
  expect(html).toContain('name="expected"');
  expect(html).toContain(ASSIGNMENT);
  expect(html).toContain(">Confirmar<");
  // A plain button that asks before answering (owner, 04/12/2026).
  expect(html).toMatch(/<button[^>]*type="button"[^>]*>No puedo</);
  // The only submit is the hidden one the modal presses.
  expect(html).toMatch(/<button type="submit" class="answer-submit"/);
  expect(html).not.toContain("<summary>No puedo</summary>");
  expect(html).not.toContain(">Ver y confirmar<");
});
it("falls back to the links when the person or the snapshot is unknown", async () => {
  m.mine.mockResolvedValue({
    data: [row(MEETING, "Encuentro A", "2099-11-01T13:30:00Z")],
    error: null,
  });
  withOwnPerson(null);
  expect(renderToStaticMarkup(await Dashboard({}))).toContain(
    ">Ver y confirmar<",
  );
  withOwnPerson(snapshot(ME), null);
  expect(renderToStaticMarkup(await Dashboard({}))).toContain(
    ">Ver y confirmar<",
  );
  // A snapshot with nobody's row for this person has nothing to answer.
  withOwnPerson(snapshot("77777777-7777-4777-8777-777777777777"));
  expect(renderToStaticMarkup(await Dashboard({}))).toContain(
    ">Ver y confirmar<",
  );
});

it("CONF-8: with a meeting post and a specific activity, «Confirmo» sends only the meeting post", async () => {
  m.mine.mockResolvedValue({
    data: [row(MEETING, "Encuentro A", "2099-11-01T13:30:00Z")],
    error: null,
  });
  const post = ASSIGNMENT;
  const activity = "66666666-6666-4666-8666-666666666662";
  const base = snapshot(ME).assignments[0];
  withOwnPerson({
    ...snapshot(ME),
    assignments: [
      { ...base, id: post, activity: "Puesto de la reunión" },
      { ...base, id: activity, activity: "Alabanza" },
    ],
  });
  const html = renderToStaticMarkup(await Dashboard({}));
  const expected = html.match(/name="expected" value="([^"]*)"/)?.[1] ?? "";
  expect(expected).toContain(post);
  expect(expected).not.toContain(activity);
});
