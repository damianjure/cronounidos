import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  nav: vi.fn(),
  confirmar: vi.fn(),
  invitaciones: vi.fn(),
  porAprobar: vi.fn(),
  joins: vi.fn(),
  people: vi.fn(),
  tables: {} as Record<string, unknown[]>,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.nav }));
vi.mock("@/lib/respuestas", async (original) => ({
  ...(await original<typeof import("@/lib/respuestas")>()),
  loadConfirmar: m.confirmar,
}));
vi.mock("@/lib/my-invitations", () => ({ loadInvitations: m.invitaciones }));
vi.mock("@/lib/por-aprobar", () => ({
  loadPendingAccounts: m.porAprobar,
}));
vi.mock("@/lib/team-request-inbox", () => ({
  loadJoinRequestsToAnswer: m.joins,
}));
vi.mock("@/lib/team-person-requests", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/team-person-requests")>()),
  loadTeamPersonRequests: m.people,
}));
import { StepDownCard } from "@/components/bandeja/no-puede-seguir";
import { bandejaList } from "@/lib/bandeja";
import { loadBandeja } from "@/lib/bandeja-load";

const id = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const FUTURE = "2099-03-03";
const client = {
  rpc: m.rpc,
  from: (table: string) => {
    const q: Record<string, unknown> = {};
    for (const k of [
      "select",
      "eq",
      "is",
      "not",
      "gte",
      "in",
      "order",
      "limit",
    ])
      q[k] = () => q;
    q.then = (done: (v: unknown) => unknown) =>
      done({ data: m.tables[table] ?? [], error: null });
    return q;
  },
} as never;
const reader = { client, orgId: "org", userId: "u" };

const calls = (name: string) =>
  m.rpc.mock.calls.filter((c) => c[0] === name).length;
const MEMBER = { admin: false, special: null, programLevel: null, areas: [] };
const COORD = { ...MEMBER, programLevel: "responsible", areas: [] };
const ADMIN = { ...MEMBER, admin: true };
const RESPONSIBLE = {
  ...MEMBER,
  areas: [
    { teamId: id(70), name: "Sonido", level: "responsible" },
    { teamId: id(71), name: "Cámara", level: "responsible" },
    { teamId: id(72), name: "Música", level: "collaborator" },
  ],
};
const pendingMeeting = {
  meetingId: id(1),
  title: "Culto",
  date: FUTURE,
  managesOthers: false,
  own: [
    {
      id: id(2),
      status: "pending",
      respondedAt: null,
      personId: id(3),
      personName: "Alex Ejemplo",
      teamName: "Sonido",
      roleName: "FOH",
      activity: "Puesto de la reunión",
      history: [],
    },
  ],
};
const staffingFor = (
  meeting: number,
  teams: { id: string; canAssign?: boolean }[],
) => ({
  meetingId: id(meeting),
  title: "Culto",
  version: 1,
  closed: false,
  teams: teams.map((t) => ({
    id: t.id,
    name: "Sonido",
    configure: false,
    canAssign: t.canAssign,
    roles: [],
    people: [],
    positions: [],
  })),
});
let down: string[] = [];
beforeEach(() => {
  vi.resetAllMocks();
  m.tables = {};
  down = [];
  m.nav.mockResolvedValue(MEMBER);
  m.confirmar.mockResolvedValue({
    ownPersonId: id(3),
    meetings: [pendingMeeting],
    proposals: [],
    failed: false,
    proposalsFailed: false,
  });
  m.invitaciones.mockResolvedValue({
    proposals: [],
    offers: [],
    rehearsals: [],
    accepted: 0,
    count: 0,
    failed: false,
  });
  m.porAprobar.mockResolvedValue([]);
  m.joins.mockResolvedValue({ rows: [], error: null });
  m.people.mockResolvedValue({ rows: [], error: null });
  m.rpc.mockImplementation(async (name: string) => {
    if (down.includes(name)) return { data: null, error: { message: "down" } };
    return { data: [], error: null };
  });
});

describe("the day of a meeting changed", () => {
  const notice = (meeting: number, previousDate: string) => ({
    meeting_id: id(meeting),
    payload_json: { date: FUTURE, previousDate, previousTime: "11:00" },
  });
  const meetingAt = (n: number, status: string) => ({
    ...pendingMeeting,
    meetingId: id(n),
    own: [{ ...pendingMeeting.own[0], id: id(100 + n), status }],
  });
  const reading = (answer: () => unknown) => {
    const reads: { filters: unknown[][] }[] = [];
    const base = client as unknown as { from: (t: string) => unknown };
    return {
      reads,
      client: {
        rpc: m.rpc,
        from: (table: string) => {
          const filters: unknown[][] = [];
          const q: Record<string, unknown> = {};
          for (const k of ["select", "eq", "gte", "order", "limit"])
            q[k] = (...args: unknown[]) => {
              filters.push([k, ...args]);
              if (args[1] === "schedule_changed") {
                reads.push({ filters });
                q.then = (done: (v: unknown) => unknown) => done(answer());
              }
              return q;
            };
          q.then = (done: (v: unknown) => unknown) =>
            done({ data: [], error: null });
          return table === "assignment_notifications" ? q : base.from(table);
        },
      } as never,
    };
  };
  const many = () =>
    m.confirmar.mockResolvedValue({
      ownPersonId: id(3),
      meetings: [
        meetingAt(1, "pending"),
        meetingAt(2, "unsure"),
        meetingAt(3, "confirmed"),
        meetingAt(4, "pending"),
      ],
      proposals: [],
      failed: false,
      proposalsFailed: false,
    });
  const data = [
    notice(1, "2099-02-24"),
    notice(2, "2099-02-25"),
    notice(3, "2099-02-26"),
  ];

  it("one read of the person's own notices serves every waiting card", async () => {
    many();
    const { client, reads } = reading(() => ({ data, error: null }));
    const load = await loadBandeja({ ...reader, client, dateChanges: true });
    expect(load.meetings.map((x) => x.movedFrom)).toEqual([
      { date: "2099-02-24", time: "11:00" },
      { date: "2099-02-25", time: "11:00" },
      // Already answered, and one that did not move.
      null,
      null,
    ]);
    expect(reads).toHaveLength(1);
    expect(reads[0].filters).toContainEqual(["eq", "user_id", "u"]);
  });

  it("runs next to the turns, not after them", async () => {
    let turns: (value: unknown) => void = () => {};
    m.confirmar.mockReturnValue(new Promise((done) => (turns = done)));
    const { client, reads } = reading(() => ({ data, error: null }));
    const loading = loadBandeja({ ...reader, client, dateChanges: true });
    await new Promise((done) => setTimeout(done));
    expect(reads).toHaveLength(1);
    turns({ ownPersonId: id(3), meetings: [], proposals: [] });
    await loading;
  });

  it("a failed read leaves the cards as they were", async () => {
    many();
    for (const answer of [
      () => ({ data: null, error: { message: "down" } }),
      () => {
        throw new Error("network");
      },
    ]) {
      const { client } = reading(answer);
      const load = await loadBandeja({ ...reader, client, dateChanges: true });
      expect(load.failed).toEqual([]);
      expect(load.meetings).toHaveLength(4);
      expect(load.meetings.every((x) => x.movedFrom === null)).toBe(true);
    }
  });

  it("who only counts does not ask", async () => {
    const { client, reads } = reading(() => ({ data, error: null }));
    await loadBandeja({ ...reader, client });
    expect(reads).toHaveLength(0);
  });
});

describe("loadBandeja", () => {
  it("reads only what a plain member may have: no reviews, accounts or team requests", async () => {
    const load = await loadBandeja(reader);
    expect(load.failed).toEqual([]);
    expect(calls("list_pending_reviews")).toBe(0);
    expect(calls("coverage_matrix")).toBe(0);
    expect(m.porAprobar).not.toHaveBeenCalled();
    expect(m.joins).not.toHaveBeenCalled();
    expect(m.people).not.toHaveBeenCalled();
    expect(bandejaList(load).map((i) => i.kind)).toEqual(["turno"]);
  });

  it("reads pending reviews only for who publishes, and accounts only for Admin", async () => {
    m.nav.mockResolvedValue(COORD);
    const review = {
      meetingId: id(5),
      title: "Jóvenes",
      date: FUTURE,
      submittedAt: "2099-01-01T00:00:00Z",
      submittedBy: "Tomás",
      stale: false,
    };
    m.rpc.mockImplementation(async (name: string) => ({
      data: name === "list_pending_reviews" ? [review] : [],
      error: null,
    }));
    const coord = await loadBandeja(reader);
    expect(coord.reviews).toHaveLength(1);
    expect(m.porAprobar).not.toHaveBeenCalled();

    m.nav.mockResolvedValue(ADMIN);
    m.porAprobar.mockResolvedValue([
      { userId: id(8), personId: null, name: "Lucía", email: null },
    ]);
    const admin = await loadBandeja(reader);
    expect(admin.accounts.map((a) => a.name)).toEqual(["Lucía"]);
  });

  it("reads person requests for every team the user is Responsable of", async () => {
    m.nav.mockResolvedValue(RESPONSIBLE);
    const nico = {
      id: id(80),
      personName: "Nico",
      teamId: id(70),
      teamName: "Sonido",
      askedBy: null,
      note: "Quiero aprender",
    };
    m.joins.mockResolvedValue({ rows: [nico], error: false });
    m.people.mockImplementation(
      async (_c: unknown, _o: string, team: string) => ({
        rows:
          team === id(71)
            ? [
                {
                  id: id(81),
                  personName: "Ana",
                  teamName: "Cámara",
                  status: "pending",
                  mine: false,
                },
                {
                  id: id(82),
                  personName: "Beto",
                  teamName: "Cámara",
                  status: "pending",
                  mine: true,
                },
                {
                  id: id(83),
                  personName: "Cleo",
                  teamName: "Cámara",
                  status: "accepted",
                  mine: false,
                },
                {
                  id: id(88),
                  personName: "Eva",
                  teamName: "Cámara",
                  status: "accepted",
                  mine: false,
                  invitationRetry: true,
                },
              ]
            : [],
        error: null,
      }),
    );
    const load = await loadBandeja(reader);
    // One read: the database decides which requests are theirs to answer.
    expect(m.joins).toHaveBeenCalledTimes(1);
    expect(load.people.find((p) => p.id === nico.id)?.join).toEqual(nico);
    expect(load.people.map((p) => p.personName).sort()).toEqual([
      "Ana",
      "Eva",
      "Nico",
    ]);
    expect(
      load.people.find((person) => person.id === id(88))?.invitationRetry,
    ).toBe(true);
  });

  it("Admin also answers the requests of the teams nobody leads", async () => {
    m.nav.mockResolvedValue(ADMIN);
    const row = {
      teamId: id(75),
      teamName: "Traslados",
      status: "pending",
      mine: false,
      confirmer: null,
    };
    m.people.mockResolvedValue({
      rows: [
        { ...row, id: id(84), personName: "Dina" },
        { ...row, id: id(85), personName: "Elio", confirmer: "Ana" },
        { ...row, id: id(86), personName: "Fede", mine: true },
        { ...row, id: id(87), personName: "Gema", status: "rejected" },
      ],
      error: null,
    });
    const load = await loadBandeja(reader);
    expect(load.people).toEqual([
      {
        id: id(84),
        teamId: id(75),
        teamName: "Traslados",
        personName: "Dina",
      },
    ]);
  });

  it("each source fails on its own: the rest is still there", async () => {
    m.nav.mockResolvedValue(COORD);
    down = ["list_requests", "my_feedback_requests", "list_pending_reviews"];
    const load = await loadBandeja(reader);
    expect(load.failed.sort()).toEqual(["borradores", "feedback", "pedidos"]);
    expect(bandejaList(load).map((i) => i.kind)).toEqual(["turno"]);
  });

  it("a reader that throws only fails its own part", async () => {
    m.invitaciones.mockRejectedValue(new Error("boom"));
    m.confirmar.mockResolvedValue({
      ownPersonId: id(3),
      meetings: [],
      proposals: [],
      failed: true,
      proposalsFailed: false,
    });
    const load = await loadBandeja(reader);
    expect(load.failed.sort()).toEqual(["invitaciones", "turnos"]);
  });

  it("an unknown set of permissions is reported, never read as «none»", async () => {
    m.nav.mockResolvedValue(null);
    const load = await loadBandeja(reader);
    expect(load.failed).toContain("permisos");
  });

  it("a returned draft shows only while it is still returned", async () => {
    m.tables.assignment_notifications = [
      {
        meeting_id: id(50),
        payload_json: { title: "A", date: FUTURE, reason: "Falta" },
      },
      { meeting_id: id(51), payload_json: { title: "B", date: FUTURE } },
      // Its meeting was cancelled afterwards: it asks for nothing more.
      { meeting_id: id(52), payload_json: { title: "C", date: FUTURE } },
    ];
    m.tables.meetings = [{ id: id(52) }];
    m.rpc.mockImplementation(
      async (name: string, args?: { p_meeting?: string }) => ({
        data:
          name === "get_meeting_review"
            ? { status: args?.p_meeting === id(51) ? "pending" : "returned" }
            : [],
        error: null,
      }),
    );
    const load = await loadBandeja(reader);
    expect(load.returned.map((r) => r.meetingId)).toEqual([id(50)]);
  });

  it("asks who stepped down without waiting for the staffing read, and drops it for a team it may not decide", async () => {
    m.nav.mockResolvedValue(ADMIN);
    m.tables.meetings = [{ id: id(60), title: "Culto", date: FUTURE }];
    let answer = () => {};
    m.rpc.mockImplementation((name: string) => {
      if (name === "coverage_matrix")
        return Promise.resolve({
          data: [70, 71].map((team) => ({
            meetingId: id(60),
            teamId: id(team),
            teamName: "Sonido",
            roleId: id(90),
            roleName: "FOH",
            priority: "required",
            status: "unavailable",
          })),
          error: null,
        });
      if (name === "team_stepped_down")
        return Promise.resolve({
          data: [{ personName: "Ana", roleName: "FOH" }],
          error: null,
        });
      if (name === "get_meeting_staffing")
        return new Promise((resolve) => {
          answer = () =>
            resolve({
              data: staffingFor(60, [
                { id: id(70), canAssign: true },
                { id: id(71), canAssign: false },
              ]),
              error: null,
            });
        });
      return Promise.resolve({ data: [], error: null });
    });
    const loading = loadBandeja(reader);
    await vi.waitFor(() => expect(calls("team_stepped_down")).toBe(2));
    answer();
    const load = await loading;
    expect(load.failed).toEqual([]);
    expect(load.gaps.map((g) => [g.teamId, g.names])).toEqual([
      [id(70), ["Ana"]],
    ]);
  });

  describe("«no puede» of someone added straight to an activity, without a post", () => {
    const person = (
      n: number,
      personName: string,
      teamId: string | null,
      status = "unavailable",
      over: object = {},
    ) => ({
      id: id(n),
      personId: id(n + 100),
      personName,
      teamId,
      roleName: "Guitarra",
      status,
      ...over,
    });
    const open = (
      blocks: unknown,
      over: Record<string, unknown> = {},
      error: object | null = null,
    ) => {
      m.nav.mockResolvedValue(RESPONSIBLE);
      m.tables.meetings = [
        { id: id(60), title: "Culto", date: FUTURE },
        { id: id(61), title: "Vigilia", date: FUTURE },
      ];
      m.tables.assignments = [{ meeting_id: id(60) }, { meeting_id: id(60) }];
      m.rpc.mockImplementation(async (name: string) =>
        name === "get_block_staffing"
          ? { data: blocks, error }
          : { data: over[name] ?? [], error: null },
      );
    };
    afterEach(() => {
      delete m.tables.assignments;
    });

    it("is a row to replace, once per person, only for the own teams", async () => {
      open([
        person(1, "Tomás Ríos", id(70)),
        person(1, "Tomás Ríos", id(70)), // the same one in two activities
        person(2, "Ana Paz", id(70), "unavailable", { leftTeam: true }),
        person(3, "Bruno Sol", id(70), "confirmed"),
        person(4, "Eva Luz", id(99)), // a team that is not theirs
        person(5, "Leo Mar", null),
      ]);
      const load = await loadBandeja(reader);
      expect(load.gaps).toEqual([
        {
          meetingId: id(60),
          teamId: id(70),
          teamName: "Sonido",
          title: "Culto",
          date: FUTURE,
          names: ["Tomás Ríos"],
          left: ["Ana Paz"],
        },
      ]);
      expect(bandejaList(load).filter((i) => i.kind === "puesto")).toHaveLength(
        1,
      );
      expect(load.failed).toEqual([]);
      // Only the meeting that has one is asked.
      expect(calls("get_block_staffing")).toBe(1);
    });

    describe("with changes not published yet", () => {
      // The draft keeps its own copy, still waiting; the answer is in what is
      // published.
      const published = (blocks: unknown[]) => {
        open(blocks, {
          get_meeting_confirmations: {
            meetingId: id(60),
            title: "Culto",
            date: FUTURE,
            assignments: [
              {
                id: id(1),
                personId: id(101),
                personName: "Tomás Ríos",
                teamName: "Sonido",
                roleName: "Guitarra",
                activity: "Alabanza",
                status: "unavailable",
                respondedAt: "2026-12-31T20:00:00+00:00",
                history: [],
              },
            ],
          },
        });
        m.tables.assignments = [
          { id: id(1), meeting_id: id(60), team_id: id(70) },
        ];
      };

      it("the answer given on the published version still asks for someone", async () => {
        published([person(7, "Tomás Ríos", id(70), "pending")]);
        const load = await loadBandeja(reader);
        expect(load.gaps.map((g) => [g.teamId, g.names])).toEqual([
          [id(70), ["Tomás Ríos"]],
        ]);
      });

      it("leaves once the draft has who replaces them", async () => {
        published([
          person(8, "Bruno Sol", id(70), "pending", {
            replaces: [{ id: id(1), personName: "Tomás Ríos" }],
          }),
        ]);
        expect((await loadBandeja(reader)).gaps).toEqual([]);
      });
    });

    it("who may not read one meeting just does not see it: nothing failed", async () => {
      open(null, {}, { code: "42501" });
      const load = await loadBandeja(reader);
      expect(load.failed).toEqual([]);
      expect(load.gaps).toEqual([]);
    });

    it("joins the open posts of that team and meeting in the same row", async () => {
      open([person(1, "Tomás Ríos", id(70))], {
        coverage_matrix: [
          {
            meetingId: id(60),
            teamId: id(70),
            teamName: "Sonido",
            roleId: id(90),
            roleName: "FOH",
            priority: "required",
            status: "unavailable",
          },
        ],
        team_stepped_down: [{ personName: "Diego Paz", roleName: "FOH" }],
      });
      const load = await loadBandeja(reader);
      expect(load.gaps.map((g) => g.names)).toEqual([
        ["Diego Paz", "Tomás Ríos"],
      ]);
    });

    it("a failed read says so and keeps the open posts", async () => {
      open(null, {}, { code: "XX000" });
      const load = await loadBandeja(reader);
      expect(load.failed).toContain("puestos");
      expect(load.gaps).toEqual([]);
    });
  });

  it("«Alguien de tu equipo no puede»: unavailable posts of the next meetings, own teams only, no replacement", async () => {
    m.nav.mockResolvedValue(RESPONSIBLE);
    m.tables.meetings = [{ id: id(60), title: "Culto", date: FUTURE }];
    const post = (team: string, status: string, roleName = "FOH") => ({
      meetingId: id(60),
      teamId: team,
      teamName: "Sonido",
      roleId: id(90),
      roleName,
      priority: "required",
      status,
    });
    m.rpc.mockImplementation(async (name: string) => {
      if (name === "coverage_matrix")
        return {
          data: [
            post(id(70), "unavailable"),
            post(id(70), "confirmed", "Monitores"),
            post(id(99), "unavailable"), // a team that is not theirs
            post(id(72), "unavailable"), // collaborator, not Responsable
          ],
          error: null,
        };
      if (name === "team_stepped_down")
        return {
          data: [
            { personName: "Diego", roleName: "FOH" },
            { personName: "Ana", roleName: "FOH", leftTeam: true },
          ],
          error: null,
        };
      return { data: [], error: null };
    });
    const load = await loadBandeja(reader);
    expect(load.gaps).toHaveLength(1);
    expect(load.gaps[0]).toMatchObject({ meetingId: id(60), teamId: id(70) });
    expect(load.gaps[0].names).toEqual(["Diego"]);
    expect(load.gaps[0].left).toEqual(["Ana"]);
    expect(calls("coverage_matrix")).toBe(1);
    expect(calls("team_stepped_down")).toBe(1);
  });

  describe("«No puedo seguir» in a running meeting", () => {
    const step = (role = "FOH") => ({
      id: id(200),
      assignment_id: id(201),
      meeting_id: id(60),
      title: "Culto",
      team_id: id(70),
      team_name: "Sonido",
      role_name: role,
      person_name: "Tomás Ríos",
    });
    // `left`: the post whose holder stepped down live, by its place in `roles`.
    const open = (
      roles: (string | { name: string; priority: string })[],
      people: [string, string][],
      left = 0,
    ) => {
      const posts = roles.map((r) =>
        typeof r === "string" ? { name: r, priority: "required" } : r,
      );
      const team = staffingFor(60, [{ id: id(70), canAssign: true }]);
      const seats = posts.map((post, i) => ({
        id: id(300 + i),
        role: post.name,
        priority: post.priority,
        index: i + 1,
        assignment: {
          id: i === left ? id(201) : id(400 + i),
          personId: id(500 + i),
          personName: "Alex Ejemplo",
          status: "unavailable",
          respondedAt: null,
        },
        history: [],
      }));
      m.nav.mockResolvedValue(RESPONSIBLE);
      m.tables.meetings = [{ id: id(60), title: "Culto", date: FUTURE }];
      m.rpc.mockImplementation(async (name: string) => {
        if (down.includes(name))
          return { data: null, error: { message: "down" } };
        if (name === "get_meeting_staffing")
          return {
            data: {
              ...team,
              teams: team.teams.map((t) => ({ ...t, positions: seats })),
            },
            error: null,
          };
        const data: Record<string, unknown[]> = {
          live_replacements_to_choose: [step()],
          coverage_matrix: posts.map(({ name: roleName, priority }) => ({
            meetingId: id(60),
            teamId: id(70),
            teamName: "Sonido",
            roleId: id(90),
            roleName,
            priority,
            status: "unavailable",
          })),
          team_stepped_down: people.map(([personName, roleName]) => ({
            personName,
            roleName,
          })),
        };
        return { data: data[name] ?? [], error: null };
      });
    };

    it("is one card, first, and not repeated as an open post", async () => {
      open(["FOH"], [["Tomás Ríos", "FOH"]]);
      const load = await loadBandeja(reader);
      expect(load.stepDowns.map((s) => s.personName)).toEqual(["Tomás Ríos"]);
      expect(load.gaps).toEqual([]);
      expect(bandejaList(load).map((i) => i.kind)).toEqual(["vivo", "turno"]);
      expect(calls("live_replacements_to_choose")).toBe(1);
    });

    it("the other open posts of the team keep their row", async () => {
      open(
        ["FOH", "Monitores"],
        [
          ["Tomás Ríos", "FOH"],
          ["Diego Paz", "Monitores"],
        ],
      );
      const load = await loadBandeja(reader);
      expect(load.gaps.map((g) => g.names)).toEqual([["Diego Paz"]]);
    });

    it("an optional post left live never hides a required one of the same name", async () => {
      open(
        [{ name: "FOH", priority: "optional" }, "FOH"],
        [
          ["Tomás Ríos", "FOH"],
          ["Diego Paz", "FOH"],
        ],
      );
      const load = await loadBandeja(reader);
      expect(load.stepDowns.map((s) => s.personName)).toEqual(["Tomás Ríos"]);
      expect(load.gaps.map((g) => g.names)).toEqual([["Diego Paz"]]);
    });

    it("of two required posts with the same name only the one left live goes", async () => {
      open(["FOH", "FOH"], [], 1);
      const load = await loadBandeja(reader);
      expect(load.gaps.map((g) => g.posts)).toEqual([["FOH"]]);
    });

    it("without knowing which post was left, no open post is hidden", async () => {
      open(["FOH"], []);
      down = ["get_meeting_staffing"];
      const load = await loadBandeja(reader);
      expect(load.gaps.map((g) => g.posts)).toEqual([["FOH"]]);
    });

    it("a failed read says so and hides no open post", async () => {
      open(["FOH"], [["Tomás Ríos", "FOH"]]);
      down = ["live_replacements_to_choose"];
      const load = await loadBandeja(reader);
      expect(load.failed).toContain("puestos");
      expect(load.gaps.map((g) => g.names)).toEqual([["Tomás Ríos"]]);
    });

    it("is not asked for who covers no team", async () => {
      await loadBandeja(reader);
      expect(calls("live_replacements_to_choose")).toBe(0);
    });

    it("says who, which post and where the replacement is chosen", async () => {
      open(["FOH"], []);
      const load = await loadBandeja(reader);
      const html = renderToStaticMarkup(
        createElement(StepDownCard, { step: load.stepDowns[0] }),
      );
      const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      expect(text).toContain("Ahora Tomás no puede seguir");
      expect(text).toContain(
        "Sonido · FOH · Culto. El puesto está sin cubrir.",
      );
      expect(html).toContain(
        `href="/cronograma/${id(60)}/personas?reemplazos=1#reemplazos"`,
      );
    });
  });

  it("a draft names nobody: its open posts are said as posts, never as people", async () => {
    m.nav.mockResolvedValue(RESPONSIBLE);
    m.tables.meetings = [{ id: id(60), title: "Culto", date: FUTURE }];
    m.rpc.mockImplementation(async (name: string) => ({
      data:
        name === "coverage_matrix"
          ? [
              {
                meetingId: id(60),
                teamId: id(70),
                teamName: "Sonido",
                roleId: id(90),
                roleName: "FOH",
                priority: "required",
                status: "unavailable",
              },
            ]
          : [],
      error: null,
    }));
    const load = await loadBandeja(reader);
    expect(load.gaps[0]).toMatchObject({ names: [], posts: ["FOH"] });
  });

  it("a «No puedo» in the fifth meeting, months ahead, is listed too", async () => {
    m.nav.mockResolvedValue(COORD);
    const dates = ["03-01", "03-08", "03-15", "03-22", "06-07"];
    m.tables.meetings = dates.map((d, i) => ({
      id: id(60 + i),
      title: "Culto",
      date: `2099-${d}`,
    }));
    m.rpc.mockImplementation(
      async (name: string, args: { p_from: string; p_to: string }) => ({
        data:
          name === "coverage_matrix" &&
          args.p_from <= "2099-06-07" &&
          args.p_to > "2099-06-07"
            ? [
                {
                  meetingId: id(64),
                  teamId: id(70),
                  teamName: "Sonido",
                  roleId: id(90),
                  roleName: "FOH",
                  priority: "required",
                  status: "unavailable",
                },
              ]
            : [],
        error: null,
      }),
    );
    const load = await loadBandeja(reader);
    expect(load.gaps.map((g) => g.meetingId)).toEqual([id(64)]);
    // The four of March share one read; the far one has its own.
    expect(calls("coverage_matrix")).toBe(2);
  });

  it("a failed coverage read says so instead of reading «nothing missing»", async () => {
    m.nav.mockResolvedValue(RESPONSIBLE);
    m.tables.meetings = [{ id: id(60), title: "Culto", date: FUTURE }];
    down = ["coverage_matrix"];
    const load = await loadBandeja(reader);
    expect(load.failed).toContain("puestos");
  });

  it("a gap of a team whose Responsable assigns is not shown to Coordinación; one staffing read per meeting", async () => {
    m.nav.mockResolvedValue(COORD);
    m.tables.meetings = [{ id: id(60), title: "Culto", date: FUTURE }];
    const post = (team: string) => ({
      meetingId: id(60),
      teamId: team,
      teamName: "Sonido",
      roleId: id(90),
      roleName: "FOH",
      priority: "required",
      status: "unavailable",
    });
    m.rpc.mockImplementation(async (name: string) => {
      if (name === "coverage_matrix")
        return { data: [post(id(70)), post(id(71))], error: null };
      if (name === "get_meeting_staffing")
        return {
          data: staffingFor(60, [
            { id: id(70), canAssign: false },
            { id: id(71), canAssign: true },
          ]),
          error: null,
        };
      return { data: [], error: null };
    });
    const load = await loadBandeja(reader);
    expect(load.gaps.map((g) => g.teamId)).toEqual([id(71)]);
    expect(calls("get_meeting_staffing")).toBe(1);
  });

  it("a failed staffing read keeps the gap", async () => {
    m.nav.mockResolvedValue(COORD);
    m.tables.meetings = [{ id: id(60), title: "Culto", date: FUTURE }];
    down = ["get_meeting_staffing"];
    m.rpc.mockImplementation(async (name: string) => {
      if (name === "get_meeting_staffing")
        return { data: null, error: { message: "down" } };
      if (name === "coverage_matrix")
        return {
          data: [
            {
              meetingId: id(60),
              teamId: id(70),
              teamName: "Sonido",
              roleId: id(90),
              roleName: "FOH",
              priority: "required",
              status: "unavailable",
            },
          ],
          error: null,
        };
      return { data: [], error: null };
    });
    const load = await loadBandeja(reader);
    expect(load.gaps).toHaveLength(1);
    expect(load.failed).toEqual([]);
  });

  it("coverage_matrix gets p_to 42 days after the first meeting, also with one meeting or all on one day", async () => {
    m.nav.mockResolvedValue(COORD);
    for (const meetings of [
      [{ id: id(60), title: "Culto", date: "2099-03-03" }],
      [
        { id: id(60), title: "Culto", date: "2099-03-03" },
        { id: id(61), title: "Tarde", date: "2099-03-03" },
      ],
    ]) {
      m.rpc.mockClear();
      m.tables.meetings = meetings;
      await loadBandeja(reader);
      const args = m.rpc.mock.calls.find((c) => c[0] === "coverage_matrix")![1];
      expect(args).toMatchObject({ p_from: "2099-03-03", p_to: "2099-04-14" });
    }
  });

  it("the number is the length of the list", async () => {
    m.rpc.mockImplementation(async (name: string) => ({
      data:
        name === "list_requests"
          ? [
              {
                id: id(30),
                meetingId: id(1),
                meetingTitle: "Culto",
                date: FUTURE,
                body: "¿Cuántos micrófonos?",
                state: "pending",
                answer: null,
                sender: null,
                to: "Sonido",
                answeredBy: null,
                canAnswer: true,
              },
            ]
          : [],
      error: null,
    }));
    const load = await loadBandeja(reader);
    expect(bandejaList(load)).toHaveLength(2);
  });

  describe("swaps the planner decides (the «cambio» item)", () => {
    const swapNotice = (n: number, assignment: number, over = {}) => ({
      id: id(n),
      kind: "planner_swap_request",
      assignment_id: id(assignment),
      meeting_id: id(500),
      payload_json: { title: "Culto", date: FUTURE },
      created_at: "2099-01-01T00:00:00Z",
      read_at: null,
      ...over,
    });
    const swapWorld = (
      status = "published",
      date = FUTURE,
      notices = [swapNotice(60, 600)],
    ) => {
      m.tables.assignment_notifications = notices;
      m.tables.swap_requests = [{ assignment_id: id(600) }];
      m.tables.meetings = [{ id: id(500), status, date }];
    };

    it("lists a pending swap with its meeting date", async () => {
      swapWorld();
      const load = await loadBandeja(reader);
      expect(load.failed).toEqual([]);
      expect(load.swaps.map((w) => [w.notice.id, w.date])).toEqual([
        [id(60), FUTURE],
      ]);
      expect(bandejaList(load).map((i) => i.kind)).toContain("cambio");
    });

    it("keeps asking after the notice was read: «Marcar avisos leídos» cannot silence it", async () => {
      swapWorld("published", FUTURE, [
        swapNotice(60, 600, { read_at: "2099-01-02T00:00:00Z" }),
      ]);
      const load = await loadBandeja(reader);
      expect(load.swaps).toHaveLength(1);
    });

    it.each([
      ["cancelled", FUTURE],
      ["finished", FUTURE],
      ["published", "2020-01-05"],
    ])(
      "a %s / %s meeting no longer asks for a decision",
      async (status, date) => {
        swapWorld(status, date);
        const load = await loadBandeja(reader);
        expect(load.swaps).toEqual([]);
      },
    );

    it("a swap with no pending request left is not asked", async () => {
      swapWorld();
      m.tables.swap_requests = [];
      expect((await loadBandeja(reader)).swaps).toEqual([]);
    });

    it("asks once per assignment, with its newest notice", async () => {
      swapWorld("published", FUTURE, [
        swapNotice(61, 600, { created_at: "2099-01-03T00:00:00Z" }),
        swapNotice(60, 600),
      ]);
      const load = await loadBandeja(reader);
      expect(load.swaps.map((w) => w.notice.id)).toEqual([id(61)]);
    });

    it("a failed read is reported, never an empty list", async () => {
      const base = client as unknown as { from: (t: string) => unknown };
      const failing = {
        rpc: m.rpc,
        from: (table: string) =>
          table === "swap_requests"
            ? {
                select: () => ({
                  eq: () => ({
                    in: async () => ({ data: null, error: { message: "db" } }),
                  }),
                }),
              }
            : base.from(table),
      } as never;
      swapWorld();
      const load = await loadBandeja({ ...reader, client: failing });
      expect(load.failed).toContain("cambios");
    });
    it("a swap of a team whose Responsable assigns is not asked of whoever cannot assign", async () => {
      swapWorld();
      m.tables.swap_requests = [{ assignment_id: id(600), team_id: id(70) }];
      m.rpc.mockImplementation(async (name: string) => ({
        data:
          name === "get_meeting_staffing"
            ? staffingFor(500, [{ id: id(70), canAssign: false }])
            : [],
        error: null,
      }));
      expect((await loadBandeja(reader)).swaps).toEqual([]);
      expect(calls("get_meeting_staffing")).toBe(1);
    });

    it("keeps the swap when the team may be assigned or the staffing read fails", async () => {
      swapWorld();
      m.tables.swap_requests = [{ assignment_id: id(600), team_id: id(70) }];
      m.rpc.mockImplementation(async (name: string) => ({
        data:
          name === "get_meeting_staffing"
            ? staffingFor(500, [{ id: id(70), canAssign: true }])
            : [],
        error: null,
      }));
      expect((await loadBandeja(reader)).swaps).toHaveLength(1);
      m.rpc.mockImplementation(async (name: string) =>
        name === "get_meeting_staffing"
          ? { data: null, error: { message: "down" } }
          : { data: [], error: null },
      );
      expect((await loadBandeja(reader)).swaps).toHaveLength(1);
    });
  });
});
