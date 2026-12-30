import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const nav = vi.hoisted(() => vi.fn());
vi.mock("@/lib/nav-context", () => ({ loadNavContext: nav }));
const PRODUCER = { admin: true, programLevel: null, areas: [] };
import {
  NOTICE_ROLE,
  loadLeerData,
  loadUnreadCount,
  showInLeer,
  type OpenMatters,
} from "@/lib/bandeja-lectura";
import { assignmentNotice, noticeKind } from "@/lib/notifications/model";
import {
  ASSIGNMENT,
  MEETING,
  ME,
  ORG,
  fakeClient,
  note,
  notice,
} from "./bandeja-leer-fake";

const parse = (n: ReturnType<typeof notice>) => assignmentNotice.parse(n);
const none: OpenMatters = { closedMeetings: new Set() };

describe("clasificación de los avisos", () => {
  it("cada tipo de aviso está clasificado: uno nuevo sin clasificar rompe este test", () => {
    for (const kind of noticeKind.options)
      expect(
        ["responder", "nota", "lectura"],
        `falta clasificar «${kind}» en NOTICE_ROLE`,
      ).toContain(NOTICE_ROLE[kind]);
    expect(Object.keys(NOTICE_ROLE).sort()).toEqual(
      [...noticeKind.options].sort(),
    );
  });

  it("las notas no se muestran como aviso: se muestra la nota", () => {
    expect(NOTICE_ROLE.note_received).toBe("nota");
    expect(NOTICE_ROLE.note_reply).toBe("nota");
    for (const kind of ["note_received", "note_reply"])
      expect(showInLeer(parse(notice(1, kind)), none)).toBe(false);
  });

  it("lo que pide una respuesta está en Responder, y lo que informa en Leer", () => {
    for (const kind of [
      "assigned",
      "schedule_changed",
      "reminder_pending",
      "availability_asked",
      "request_received",
      "review_pending",
      "review_returned",
      "team_person_requested",
      "account_review_requested",
      "planner_swap_request",
    ] as const)
      expect(NOTICE_ROLE[kind], kind).toBe("responder");
    for (const kind of [
      "meeting_cancelled",
      "swap_approved",
      "review_published",
      "request_answered",
      "live_message",
      "invitation_accepted",
      "team_person_accepted",
    ] as const)
      expect(NOTICE_ROLE[kind], kind).toBe("lectura");
  });
});

describe("asunto abierto o resuelto", () => {
  const assigned = parse(notice(2, "assigned", { assignment_id: ASSIGNMENT }));
  it("un aviso de lectura siempre se muestra", () => {
    expect(showInLeer(parse(notice(3, "meeting_cancelled")), none)).toBe(true);
  });
  it("mientras la asignación espera tu respuesta, el aviso está en Responder", () => {
    const open = { ...none, waitingAssignments: new Set([ASSIGNMENT]) };
    expect(showInLeer(assigned, open)).toBe(false);
  });
  it("ya contestada, el aviso queda como lectura", () => {
    const answered = { ...none, waitingAssignments: new Set<string>() };
    expect(showInLeer(assigned, answered)).toBe(true);
  });
  it("si la reunión se canceló o pasó, el aviso queda como lectura aunque siga esperando", () => {
    const closed = {
      closedMeetings: new Set([MEETING]),
      waitingAssignments: new Set([ASSIGNMENT]),
    };
    expect(showInLeer(assigned, closed)).toBe(true);
  });
  it("un pedido abierto sale de Leer; resuelto, vuelve como lectura", () => {
    const asked = parse(notice(4, "request_received"));
    expect(
      showInLeer(asked, { ...none, requestMeetings: new Set([MEETING]) }),
    ).toBe(false);
    expect(showInLeer(asked, { ...none, requestMeetings: new Set() })).toBe(
      true,
    );
  });
  it("«Pidieron revisar una cuenta» sale de Leer mientras espera, y vuelve cuando se resolvió", () => {
    const asked = parse(
      notice(40, "account_review_requested", {
        meeting_id: null,
        payload_json: {
          title: "Ana Ríos pidió que revisen su cuenta",
          date: "2026-12-29",
          requested_by: MEETING,
        },
      }),
    );
    expect(
      showInLeer(asked, { ...none, accountReviews: new Set([asked.id]) }),
    ).toBe(false);
    expect(showInLeer(asked, { ...none, accountReviews: new Set() })).toBe(
      true,
    );
    expect(showInLeer(asked, none)).toBe(true);
  });
  it("«¿Podés el…?» abierto se contesta en Responder", () => {
    const asked = parse(notice(5, "availability_asked"));
    expect(
      showInLeer(asked, { ...none, askedDates: new Set(["2099-01-04"]) }),
    ).toBe(false);
    expect(showInLeer(asked, { ...none, askedDates: new Set() })).toBe(true);
  });
  it("si no se pudo comprobar el estado, el aviso se muestra igual", () => {
    expect(showInLeer(assigned, none)).toBe(true);
  });
});

describe("lectura de avisos y notas", () => {
  const ok = (rows: unknown[]) => ({ data: rows });
  it("los avisos de lo que espera respuesta salen y las notas entran una vez", async () => {
    const { client } = fakeClient(
      {
        assignment_notifications: ok([
          notice(10, "assigned", { assignment_id: ASSIGNMENT }),
          notice(11, "meeting_cancelled"),
          notice(12, "note_received"),
        ]),
        assignments: ok([
          { id: ASSIGNMENT, status: "pending", replaced_by_id: null },
        ]),
        meetings: ok([
          { id: MEETING, status: "published", date: "2099-01-04" },
        ]),
      },
      { list_team_notes: ok([note(1)]) },
    );
    const data = await loadLeerData(client, ORG, ME);
    expect(data.notices.map((n) => n.notice.kind)).toEqual([
      "meeting_cancelled",
    ]);
    expect(data.notes).toHaveLength(1);
    expect(data.failed).toEqual({ notices: false, state: false, notes: false });
  });

  it("una lectura que falla se dice en su parte y el resto se ve", async () => {
    const { client } = fakeClient(
      { assignment_notifications: { error: { message: "boom" } } },
      { list_team_notes: ok([note(1)]) },
    );
    const data = await loadLeerData(client, ORG, ME);
    expect(data.failed.notices).toBe(true);
    expect(data.notes).toHaveLength(1);
  });

  it("mis notas sin novedad no vuelven a Leer; las archivadas van al pie", async () => {
    const { client } = fakeClient(
      {},
      {
        list_team_notes: ok([
          note(1, { mine: true, unread: false }),
          note(2, { mine: true, unread: true, replyCount: 1 }),
          // La que acabo de mandar: nadie la contestó, no es novedad mía.
          note(4, { mine: true, unread: true, replyCount: 0 }),
          note(3, { archived: true }),
        ]),
      },
    );
    const data = await loadLeerData(client, ORG, ME);
    expect(data.notes.map((n) => n.id.slice(-1))).toEqual(["2"]);
    expect(data.archived.map((n) => n.id.slice(-1))).toEqual(["3"]);
  });
});

describe("loadUnreadCount", () => {
  const tables = (rows: unknown[]) => ({
    assignment_notifications: { data: rows },
  });
  it("cuenta lo sin leer que Leer mostraría: avisos de lectura y notas", async () => {
    const { client } = fakeClient(
      tables([
        notice(20, "meeting_cancelled"),
        notice(21, "meeting_closed", { read_at: "2026-12-19T17:00:00Z" }),
        notice(22, "note_received"),
        notice(23, "assigned", { assignment_id: ASSIGNMENT }),
      ]),
      {
        list_team_notes: {
          data: [
            note(1),
            note(2, { unread: false }),
            note(3, { archived: true }),
          ],
        },
      },
    );
    // Sin lectura del estado de la asignación, «assigned» queda como lectura.
    expect(await loadUnreadCount(client, ORG, ME)).toBe(3);
  });

  it("no cuenta el aviso de un asunto que sigue esperando respuesta", async () => {
    const { client } = fakeClient(
      {
        ...tables([notice(23, "assigned", { assignment_id: ASSIGNMENT })]),
        assignments: {
          data: [{ id: ASSIGNMENT, status: "pending", replaced_by_id: null }],
        },
        meetings: {
          data: [{ id: MEETING, status: "published", date: "2099-01-04" }],
        },
      },
      { list_team_notes: { data: [] } },
    );
    expect(await loadUnreadCount(client, ORG, ME)).toBe(0);
  });

  it("devuelve null, nunca cero, si falla cualquier lectura", async () => {
    for (const broken of [
      fakeClient(
        { assignment_notifications: { error: { message: "x" } } },
        { list_team_notes: { data: [] } },
      ),
      fakeClient(tables([]), { list_team_notes: { error: { message: "x" } } }),
      fakeClient(
        {
          ...tables([notice(23, "assigned", { assignment_id: ASSIGNMENT })]),
          assignments: { error: { message: "x" } },
        },
        { list_team_notes: { data: [] } },
      ),
    ])
      expect(await loadUnreadCount(broken.client, ORG, ME)).toBeNull();
  });
});

describe("un «No puedo» nunca queda sin lugar", () => {
  const TEAM = "70000000-0000-4000-8000-000000000001";
  const read = async (
    over: object,
    canAssign = true,
    ctx: object | null = PRODUCER,
    parent: string | null = null,
  ) => {
    nav.mockResolvedValue(ctx);
    const { client } = fakeClient(
      {
        assignment_notifications: {
          data: [
            notice(20, "planner_unavailable_response", {
              assignment_id: ASSIGNMENT,
            }),
          ],
        },
        assignments: {
          data: [
            {
              id: ASSIGNMENT,
              status: "unavailable",
              replaced_by_id: null,
              meeting_id: MEETING,
              meeting_required_positions: {
                team_id: TEAM,
                priority: "required",
              },
              ...over,
            },
          ],
        },
        meetings: {
          data: [
            {
              id: MEETING,
              status: "published",
              date: "2099-01-04",
              parent_meeting_id: parent,
            },
          ],
        },
      },
      {
        get_meeting_staffing: {
          data: {
            meetingId: MEETING,
            title: "Culto",
            version: 1,
            closed: false,
            teams: [
              {
                id: TEAM,
                name: "Sonido",
                configure: false,
                canAssign,
                roles: [],
                people: [],
                positions: [],
              },
            ],
          },
        },
      },
    );
    return (await loadLeerData(client, ORG, ME)).notices.length;
  };
  it("un puesto que esta persona cubre está en Responder, no en Leer", async () => {
    expect(await read({})).toBe(0);
  });
  it("una actividad, un puesto opcional o un equipo con Responsable quedan en Leer", async () => {
    expect(await read({ meeting_required_positions: null })).toBe(1);
    expect(
      await read({
        meeting_required_positions: { team_id: TEAM, priority: "optional" },
      }),
    ).toBe(1);
    expect(await read({}, false)).toBe(1);
  });
  it("quien puede asignar pero no lo tiene en Responder lo ve en Leer", async () => {
    const lead = (teamId: string) => ({
      admin: false,
      programLevel: null,
      areas: [{ teamId, level: "responsible" }],
    });
    expect(await read({}, true, lead(TEAM))).toBe(0);
    expect(await read({}, true, lead(MEETING))).toBe(1);
    expect(await read({}, true, null)).toBe(1);
    // Responder lists main meetings only.
    expect(await read({}, true, PRODUCER, ORG)).toBe(1);
  });
});

describe("«No puedo seguir» en la reunión en curso", () => {
  const needed = notice(1, "live_replacement_needed", {
    assignment_id: ASSIGNMENT,
  });
  const read = (rpcs: Parameters<typeof fakeClient>[1]) =>
    loadLeerData(
      fakeClient({ assignment_notifications: { data: [needed] } }, rpcs).client,
      ORG,
      ME,
    );

  it("mientras está en Responder no se repite en Leer; después, sí se lee", async () => {
    const open = await read({
      live_replacements_to_choose: {
        data: [
          {
            id: MEETING,
            assignment_id: ASSIGNMENT,
            meeting_id: MEETING,
            title: "Culto",
            team_id: ORG,
            team_name: "Música",
            role_name: "Guitarra",
            person_name: "Tomás Ríos",
          },
        ],
      },
    });
    expect(open.notices).toEqual([]);
    expect((await read({})).notices).toHaveLength(1);
  });

  it("si no se puede leer, el aviso queda a la vista", async () => {
    const data = await read({
      live_replacements_to_choose: { error: { message: "down" } },
    });
    expect(data.notices).toHaveLength(1);
    expect(data.failed.state).toBe(true);
  });
});
