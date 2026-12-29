import { prerender } from "react-dom/static";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/app/(interno)/disponibilidad/actions", () => ({
  requestAvailability: vi.fn(),
  requestAvailabilityFromBase: vi.fn(),
  resendAvailability: vi.fn(),
  respondAvailability: vi.fn(),
}));
vi.mock("@/app/(interno)/mi-area/equipo/actions", () => ({
  consultFormation: vi.fn(),
}));
vi.mock("@/lib/availability/asks", () => ({ loadMeetingAsks: async () => [] }));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import { createElement } from "react";
import { AvailabilityRow } from "@/components/respuestas/availability-row";
import { TeamAvailability } from "@/components/team/team-availability";
import {
  askSelection,
  dayPosts,
  postWarnings,
} from "@/lib/availability/post-warnings";

const uid = (n: number) =>
  `40000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const T = uid(1);
const MEETING = uid(2);
const DAY = "2099-12-20";

const text = async (element: import("react").ReactNode) => {
  const { prelude } = await prerender(element);
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};

const MISSING =
  "El 20/12 falta puesto libre de Guitarra. Quien pueda queda sin puesto.";

describe("warning before asking", () => {
  const meetings = [{ id: MEETING, date: DAY }];
  const row = (status: string | null, teamId = T) => ({
    meetingId: MEETING,
    teamId,
    roleName: "Guitarra",
    status,
  });

  it("says there is no post of that function in the meeting of the date", () => {
    const days = dayPosts(meetings, [row(null, uid(9))], T);
    expect(postWarnings(days, [DAY], ["Guitarra"])).toEqual([MISSING]);
  });

  it("says no post is free when all of them are taken", () => {
    const days = dayPosts(meetings, [row("confirmed")], T);
    expect(postWarnings(days, [DAY], ["Guitarra"])).toEqual([MISSING]);
  });

  it("names every function without a free post in one line per date", () => {
    const days = dayPosts(meetings, [row("confirmed")], T);
    expect(postWarnings(days, [DAY], ["Voz", "Guitarra", "Bajo"])).toEqual([
      "El 20/12 falta puesto libre de Voz, Guitarra y Bajo. Quien pueda queda sin puesto.",
    ]);
  });

  it("stays quiet with a free post and on a date without a meeting", () => {
    for (const status of [null, "unavailable"])
      expect(
        postWarnings(dayPosts(meetings, [row(status)], T), [DAY], ["Guitarra"]),
      ).toEqual([]);
    expect(
      postWarnings(dayPosts(meetings, [], T), ["2099-12-27"], ["Guitarra"]),
    ).toEqual([]);
  });

  it("reads the chosen dates and functions from each form", () => {
    const whole = new FormData();
    whole.append("dates", DAY);
    whole.set("extra", "2099-12-27");
    whole.set(`fn-${uid(3)}`, uid(5));
    expect(
      askSelection(whole, {
        people: [
          {
            id: uid(3),
            roles: [
              { id: uid(4), name: "Voz", primary: true },
              { id: uid(5), name: "Guitarra", primary: false },
            ],
          },
          { id: uid(6), roles: [{ id: uid(7), name: "Bajo", primary: true }] },
        ],
      }),
    ).toEqual({ dates: [DAY, "2099-12-27"], roles: ["Guitarra", "Bajo"] });
    const formation = new FormData();
    formation.append("dates", DAY);
    formation.set("formation", uid(8));
    expect(
      askSelection(formation, { formations: { [uid(8)]: ["Guitarra"] } }),
    ).toEqual({ dates: [DAY], roles: ["Guitarra"] });
  });
});

type Answer = {
  person_id: string;
  name: string;
  date: string;
  answer: "can" | "cannot" | "pending";
  auto_absence: boolean;
  assigned: boolean;
  meeting_id: string | null;
  role_name: string | null;
};
const answer = (over: Partial<Answer> = {}): Answer => ({
  person_id: uid(3),
  name: "Ana Prueba",
  date: DAY,
  answer: "can",
  auto_absence: false,
  assigned: false,
  meeting_id: MEETING,
  role_name: "Guitarra",
  ...over,
});

const access = (opts: {
  board?: Answer[];
  positions?: (null | string)[];
  configure?: boolean;
  offered?: unknown[];
}) => ({
  orgId: "o",
  client: {
    rpc: async (name: string) => ({
      error: null,
      data:
        name === "list_askable_teams"
          ? [{ teamId: T, name: "Música" }]
          : name === "team_availability"
            ? (opts.board ?? [])
            : name === "team_offered_days"
              ? (opts.offered ?? [])
              : name === "get_meeting_staffing"
                ? {
                    meetingId: MEETING,
                    title: "Domingo",
                    version: 1,
                    closed: false,
                    teams: [
                      {
                        id: T,
                        name: "Música",
                        configure: opts.configure ?? false,
                        roles: [],
                        people: [],
                        positions: (opts.positions ?? []).map((status, i) => ({
                          id: uid(100 + i),
                          role: "Guitarra",
                          priority: "required",
                          index: i + 1,
                          assignment: status
                            ? {
                                id: uid(200 + i),
                                personId: uid(300 + i),
                                personName: "Otra Persona",
                                status,
                                respondedAt: null,
                              }
                            : null,
                          history: [],
                        })),
                      },
                    ],
                  }
                : [],
    }),
    from: () => {
      const c: Record<string, unknown> = {};
      c.select = c.eq = c.is = c.order = c.gte = c.not = c.limit = () => c;
      c.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve({ data: [], error: null }).then(ok);
      return c;
    },
  },
});
const screen = async (opts: Parameters<typeof access>[0]) =>
  text(
    await TeamAvailability({
      access: access(opts) as never,
      formations: [],
      titled: true,
    }),
  );

const NEEDS_POST = "Falta el puesto. Lo crea Coordinación.";

describe("result of a consultation", () => {
  it("without a post says who creates it and offers no «Asignar»", async () => {
    const html = await screen({ board: [answer()] });
    expect(html).toContain("Guitarra · sin puesto");
    expect(html).toContain(NEEDS_POST);
    expect(html).not.toContain("Consultada como");
    expect(html).not.toContain(">Asignar<");
    expect(html).not.toContain("Agregar puesto");
  });

  it("offers «Agregar puesto» to whoever can configure posts", async () => {
    const html = await screen({ board: [answer()], configure: true });
    expect(html).toContain(
      `href="/cronograma/${MEETING}/personas">Agregar puesto<`,
    );
    expect(html).not.toContain(">Asignar<");
  });

  it("keeps «Asignar» when the meeting has a free post", async () => {
    const html = await screen({ board: [answer()], positions: [null] });
    expect(html).toContain(`href="/cronograma/${MEETING}/personas">Asignar<`);
    expect(html).not.toContain(NEEDS_POST);
  });

  it("says «Con puesto» for whoever already has one", async () => {
    const html = await screen({
      board: [answer({ assigned: true })],
      offered: [
        {
          person_id: uid(3),
          name: "Ana Prueba",
          day: DAY,
          role_name: "Guitarra",
          assigned: true,
        },
      ],
    });
    expect(html).toContain("con puesto");
    expect(html).not.toContain("Asignada");
  });
});

describe("one line per date", () => {
  const OTHER = "2026-12-27";
  const board = [
    answer({ name: "Ana Prueba" }),
    answer({ person_id: uid(4), name: "Beto Prueba", answer: "cannot" }),
    answer({ person_id: uid(5), name: "Caro Prueba", answer: "pending" }),
    answer({
      person_id: uid(5),
      name: "Caro Prueba",
      answer: "pending",
      date: OTHER,
    }),
  ];

  it("folds each date with its counts and opens only the first", async () => {
    const html = await screen({ board });
    expect(html.match(/<details[^>]*name="fecha"[^>]*>/g)).toHaveLength(2);
    expect(
      html.match(/<details[^>]*name="fecha"[^>]* open[^>]*>/g),
    ).toHaveLength(1);
    const first = html.slice(html.indexOf(`id="fecha-${DAY}"`));
    const line = first.slice(0, first.indexOf("</summary>"));
    expect(line).toContain("1 puede<");
    expect(line).toContain("1 sin responder<");
    expect(line).toContain("1 no puede<");
  });

  it("groups the names by answer and says why someone cannot", async () => {
    const html = await screen({
      board: [
        ...board.slice(0, 2),
        answer({
          person_id: uid(6),
          name: "Dani Prueba",
          answer: "cannot",
          auto_absence: true,
        }),
      ],
    });
    expect(html).toContain("<h3>Pueden</h3>");
    expect(html).toContain("<h3>No pueden</h3>");
    expect(html).not.toContain("<h3>Sin responder</h3>");
    expect(html).toContain("Beto Prueba, Dani Prueba (ausencia cargada)");
  });

  it("reminds every date at once, naming each person only once", async () => {
    const html = await screen({ board });
    expect(html.split("Recordarles").length - 1).toBe(1);
    expect(html).toContain("Falta responder: Caro Prueba");
    expect(html).toContain(`name="date" value="${DAY}"`);
    expect(html).toContain(`name="date" value="${OTHER}"`);
  });

  it("offers no reminder when everybody answered", async () => {
    expect(await screen({ board: [answer()] })).not.toContain("Recordarles");
  });
});

describe("order of the Availability screen", () => {
  const offered = [
    {
      person_id: uid(3),
      name: "Ana Prueba",
      day: DAY,
      role_name: null,
      assigned: false,
    },
  ];

  it("with a consultation sent asks for more days on top, folded, then the results", async () => {
    const html = await screen({ board: [answer()], offered });
    const results = html.indexOf(`id="fecha-${DAY}"`);
    const fold = html.indexOf("<summary>Preguntar por más días</summary>");
    expect(fold).toBeGreaterThan(-1);
    expect(results).toBeGreaterThan(fold);
    expect(html.indexOf("Preguntar a todo el equipo")).toBeGreaterThan(fold);
    expect(html).not.toMatch(/<details[^>]* open[^>]*ask-fold/);
    expect(html).toContain("<summary>Se ofrecieron · 1</summary>");
  });

  it("with nothing sent stays as before, with the form open", async () => {
    const html = await screen({ offered });
    expect(html).not.toContain("Preguntar por más días");
    expect(html).toContain('<h2 id="ask-title">¿Qué querés preguntar?</h2>');
    expect(html).toContain('<h2 id="offered-title">Se ofrecieron</h2>');
  });
});

// The answered date is drawn by the row of «Ya contestaste» now.
describe("the member's sent answers", () => {
  it("says an available day still has no post", async () => {
    const html = await text(
      createElement(AvailabilityRow, {
        request: {
          team_id: T,
          team_name: "Música",
          date: DAY,
          answer: "can",
          auto_absence: false,
          responded_at: null,
          role_name: "Guitarra",
        },
      }),
    );
    expect(html).toContain("Disponible · todavía sin puesto");
  });
});
