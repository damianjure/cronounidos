// Meeting summary: the open face (/resumen) and the finished face (Cierre).
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
  nav: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: () => {
    throw new Error("NEXT_REDIRECT");
  },
  useRouter: () => ({ refresh: vi.fn() }),
  unstable_rethrow: () => {},
}));
vi.mock("@/components/meeting/meeting-nav", () => ({
  MeetingNav: (props: { bare?: boolean }) =>
    createElement("i", { "data-bare": String(Boolean(props.bare)) }),
}));
vi.mock("@/lib/meeting-nav", async (original) => ({
  ...(await original<typeof import("@/lib/meeting-nav")>()),
  loadMeetingNav: m.nav,
}));
vi.mock("@/app/(interno)/cronograma/[id]/cierre/attendance-actions", () => ({
  setCierreParticipation: vi.fn(),
  setNonTeamParticipation: vi.fn(),
}));
import Summary from "../src/app/(interno)/cronograma/[id]/resumen/page";
import { MeetingRecap } from "@/components/meeting/meeting-recap";
import { CierreTeams } from "@/components/cierre/teams";
import { AdminFeedbackResults } from "@/components/cierre/feedback";
import { attentionRows } from "@/lib/meeting-summary-attention";

const id = "11111111-1111-4111-8111-111111111111";
const music = "20000000-0000-4000-8000-000000000001";
const sound = "20000000-0000-4000-8000-000000000002";

const data = {
  meetingId: id,
  title: "Ensayo de mañana",
  date: "2026-12-07",
  status: "published",
  positions: {
    total: 1,
    unassigned: 0,
    pending: 1,
    confirmed: 0,
    criticalUnassigned: 0,
  },
  tasks: { total: 2, required: 2, requiredDone: 0, unclaimed: 0 },
  attention: [
    { kind: "required", label: "Guitarra · Música · por confirmar" },
    { kind: "task", label: "Tarea vencida" },
  ],
  live: null,
};
const table = (rows: unknown) => {
  const chain = {
    select: () => chain,
    eq: () => chain,
    order: () => chain,
    in: () => chain,
    then: (resolve: (value: unknown) => unknown) =>
      Promise.resolve({ data: rows, error: null }).then(resolve),
  };
  return chain;
};
const tasks = [
  {
    id: "30000000-0000-4000-8000-000000000001",
    title: "Tarea vencida",
    team_id: music,
    due_date: "2020-01-01",
    required: true,
    done: false,
  },
  {
    id: "30000000-0000-4000-8000-000000000002",
    title: "Tarea con víspera",
    team_id: sound,
    due_date: "2999-01-01",
    required: true,
    done: false,
  },
];
const render = async () =>
  renderToStaticMarkup(await Summary({ params: Promise.resolve({ id }) }));
beforeEach(() => {
  vi.resetAllMocks();
  m.nav.mockResolvedValue({
    kind: "loaded",
    data: { date: "2026-12-07", time: "20:00", status: "published" },
  });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc, from: m.from },
  });
  m.from.mockImplementation((name: string) =>
    table(
      name === "teams"
        ? [
            { id: music, name: "Música" },
            { id: sound, name: "Sonido" },
          ]
        : tasks,
    ),
  );
  m.rpc.mockImplementation((name: string) =>
    Promise.resolve({
      data:
        name === "participation_leads"
          ? [{ teamId: sound, teamName: "Sonido", chosen: false }]
          : data,
      error: null,
    }),
  );
});

describe("open meeting", () => {
  it("2 · every item that needs attention is a link to where it gets fixed", async () => {
    const html = await render();
    const list = html.slice(
      html.indexOf("Necesitan atención"),
      html.indexOf('aria-labelledby="program-title"'),
    );
    expect(list).toContain(`href="/cronograma/${id}/personas?estado=pending"`);
    expect(list).toContain(`href="/mi-area?area=${music}&amp;meeting=${id}"`);
    expect(list).toContain(`href="/mi-area?area=${sound}&amp;meeting=${id}"`);
    expect(list).toContain(`href="/cronograma/${id}/personas#equipo-${sound}"`);
    // Title in the row, the team as a muted second line, a chevron at the end.
    expect(list).toMatch(/<strong>Guitarra<\/strong><small>Música<\/small>/);
    expect(list.match(/tap-row-arrow/g)?.length).toBe(4);
  });

  it("4 · the pill says the state; overdue comes from the due date, never from the title", () => {
    const rows = attentionRows({
      id,
      summary: data as never,
      tasks: [
        { ...tasks[0], title: "Preparar lecturas" },
        { ...tasks[1], title: "Tarea vencida" },
      ] as never,
      teams: new Map([
        [music, "Música"],
        [sound, "Sonido"],
      ]),
      leads: [{ teamId: sound, teamName: "Sonido" }],
      today: "2026-12-08",
    });
    const pills = rows.map((r) => [r.title, r.label, r.tone]);
    expect(pills).toEqual([
      ["Guitarra", "Pendiente", "warn"],
      ["Preparar lecturas", "Vencida", "bad"],
      ["Tarea vencida", "Pendiente", "warn"],
      ["Sonido", "Falta quién lidere", "warn"],
    ]);
  });
});

const recap = (realSeconds: number) => ({
  realSeconds,
  planSeconds: 8220,
  activities: { done: 0, total: 9 },
  people: 9,
  overruns: [],
});
const hero = (realSeconds: number) =>
  renderToStaticMarkup(
    createElement(MeetingRecap, {
      heading: "Domingo 13 · Domingo completo",
      recap: recap(realSeconds),
      notes: [],
    }),
  );

describe("finished meeting (Cierre)", () => {
  it("8 · without a real duration the plan is the big number and says En vivo was not used", () => {
    const html = hero(0);
    expect(html).toContain("<strong>2 h 17 min</strong>");
    expect(html).toContain("planeado · En vivo no se usó");
    expect(html).not.toContain("0 min");
    expect(html).not.toContain("duración real");
    // With a real duration, today's text stays.
    const real = hero(4500);
    expect(real).toContain("<strong>1 h 15</strong>");
    expect(real).toContain("duración real · plan 2 h 17 min");
  });

  const attendance = (state: string | null) => ({
    personId: "40000000-0000-4000-8000-000000000001",
    name: "Martín Giménez",
    state,
    effective: state ?? "worked",
    note: null,
    setBy: null,
    setAt: null,
    history: [],
  });
  const teams = (rows = [attendance("partial"), attendance(null)]) =>
    ({
      teams: [
        {
          id: sound,
          name: "Sonido",
          positions: [],
          tasks: null,
          attendance: { kind: "loaded", data: rows },
        },
      ],
      directoryFailed: false,
      positionsFailed: false,
    }) as never;
  const others = {
    participants: [],
    guests: [
      {
        ...attendance("partial"),
        id: "50000000-0000-4000-8000-000000000001",
        blockKey: "60000000-0000-4000-8000-000000000001",
        kind: "guest",
        name: "Lectura invitada",
      },
    ],
  } as never;
  const html = async (el: ReturnType<typeof createElement>) => {
    const { prelude } = await prerender(el);
    return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
  };
  const folds = () =>
    html(
      createElement(CierreTeams, {
        id,
        data: teams(),
        team: false,
        finished: true,
        nonTeam: others,
      }),
    );

  it("9 · a team with a correction says it in short form and in full for screen readers", async () => {
    const out = await folds();
    expect(out).toContain('<span aria-hidden="true">2 · 1 corregida</span>');
    expect(out).toContain(
      '<span class="sr-only">2 personas, 1 corregida</span>',
    );
    expect(out).not.toContain("2 personas · 1 corregida");
  });

  it("9b · without corrections the count keeps its words", async () => {
    const out = await html(
      createElement(CierreTeams, {
        id,
        data: teams([attendance(null)]),
        team: false,
        finished: true,
        nonTeam: null,
      }),
    );
    expect(out).toContain(">1 persona</span>");
    expect(out).not.toContain("sr-only");
  });

  const feedbackRows = (names: string[]) =>
    ({
      rows: names.map((_, i) => ({
        requestId: `r${i}`,
        personId: `p${i}`,
        userId: null,
        submittedAt: null,
        category: null,
        comment: null,
      })),
      people: new Map(names.map((n, i) => [`p${i}`, n])),
      profiles: new Map(),
    }) as never;

  it("11 · «Sin responder» is one sentence with the names, not a list of rows", () => {
    const out = renderToStaticMarkup(
      createElement(AdminFeedbackResults, {
        data: feedbackRows(["Tomás Benítez", "Juan Pérez", "Pablo Ferreyra"]),
        compact: true,
      }),
    );
    expect(out).toContain(
      '<span class="muted">Sin responder (3):</span> Tomás Benítez, Juan Pérez y Pablo Ferreyra.',
    );
    expect(out).not.toContain("<details");
    expect(out).not.toContain("<li>Tomás Benítez");
  });

  it("someone whose name cannot be read never shows an internal id", () => {
    const data = feedbackRows(["Tomás Benítez"]) as unknown as {
      people: Map<string, string>;
    };
    data.people = new Map();
    const out = renderToStaticMarkup(
      createElement(AdminFeedbackResults, {
        data: data as never,
        compact: true,
      }),
    );
    expect(out).toContain("Participante sin nombre");
    expect(out).not.toMatch(/\b[pr]0\b/);
  });
});
