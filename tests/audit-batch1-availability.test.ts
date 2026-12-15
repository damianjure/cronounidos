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
import { AvailabilityQueries } from "@/components/availability/availability-queries";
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
    expect(html).toContain("Disponible · sin puesto");
    expect(html).toContain(NEEDS_POST);
    expect(html).toContain("Se consultó como Guitarra");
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
    expect(html).toContain("Con puesto");
    expect(html).not.toContain("Asignada");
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

  it("with a consultation sent puts the results first and folds the forms", async () => {
    const html = await screen({ board: [answer()], offered });
    const results = html.indexOf(`id="fecha-${DAY}"`);
    const fold = html.indexOf("<summary>Consultar otra fecha</summary>");
    expect(results).toBeGreaterThan(-1);
    expect(fold).toBeGreaterThan(results);
    expect(html.indexOf("Consultar a todo el equipo")).toBeGreaterThan(fold);
    expect(html).not.toMatch(/<details[^>]* open[^>]*ask-fold/);
    expect(html).toContain("<summary>Se ofrecieron · 1</summary>");
  });

  it("with nothing sent stays as before, with the form open", async () => {
    const html = await screen({ offered });
    expect(html).not.toContain("Consultar otra fecha");
    expect(html).toContain('<h2 id="ask-title">Consultar fechas</h2>');
    expect(html).toContain('<h2 id="offered-title">Se ofrecieron</h2>');
  });
});

describe("the member's sent answers", () => {
  it("says an available day still has no post", async () => {
    const client = {
      rpc: async () => ({
        error: null,
        data: [
          {
            team_id: T,
            team_name: "Música",
            date: DAY,
            answer: "can",
            auto_absence: false,
            responded_at: null,
            role_name: "Guitarra",
          },
        ],
      }),
    };
    const html = await text(
      createElement(AvailabilityQueries as never, { client }),
    );
    expect(html).toContain("Disponible · todavía sin puesto");
  });
});
