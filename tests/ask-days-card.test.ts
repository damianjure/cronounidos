import { prerender } from "react-dom/static";
import { beforeEach, describe, expect, it, vi } from "vitest";

// «¿Qué querés preguntar?» (29/12/2026): one card, two options, and what
// sending would really do said before and after.
const m = vi.hoisted(() => ({
  team: vi.fn(),
  base: vi.fn(),
  formation: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/app/(interno)/disponibilidad/actions", () => ({
  requestAvailability: m.team,
  requestAvailabilityFromBase: m.base,
  resendAvailability: vi.fn(),
}));
vi.mock("@/app/(interno)/mi-area/equipo/actions", () => ({
  consultFormation: m.formation,
}));
vi.mock("@/components/team/request-days-action", () => ({
  requestTeamDays: vi.fn(),
}));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import { askDays } from "@/components/team/ask-days-action";
import { TeamAvailability } from "@/components/team/team-availability";
import {
  formationAskLines,
  rolesToAsk,
  type FormationAsk,
} from "@/lib/availability/formation-ask";

const uid = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const T = uid(1);
const F = uid(2);
const DAY = "2099-12-20";
const NEXT = "2099-12-27";
const [CARLA, HUGO, TOMAS, JULIETA, ME] = [11, 12, 13, 14, 15].map(uid);

describe("which consultation the form sends", () => {
  beforeEach(() => vi.clearAllMocks());
  const send = async (fields: Record<string, string>) => {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.set(k, v);
    await askDays(form);
    return [m.team, m.base, m.formation].map((f) => f.mock.calls.length);
  };
  it("the whole team, a habitual meeting or a formation", async () => {
    expect(await send({ teamId: T, formation: "" })).toEqual([1, 0, 0]);
    expect(await send({ teamId: T, baseId: F })).toEqual([1, 1, 0]);
    // A formation is asked by date alone, also from a habitual meeting.
    expect(await send({ teamId: T, baseId: F, formation: F })).toEqual([
      1, 1, 1,
    ]);
  });
});

describe("who already has a post, said before asking a formation", () => {
  const ask: FormationAsk = {
    members: {
      [F]: [
        { id: CARLA, name: "Carla", role: "Voz" },
        { id: HUGO, name: "Hugo", role: "Bajo" },
        { id: TOMAS, name: "Tomás", role: "Guitarra" },
        { id: JULIETA, name: "Julieta", role: "Teclado" },
      ],
    },
    placed: { [DAY]: [CARLA, HUGO] },
    settled: {},
  };
  it("names them and who is asked", () => {
    expect(formationAskLines(ask, F, [DAY])).toEqual({
      lines: [
        "Ya tienen puesto ese día: Carla y Hugo. Se les pregunta a Tomás y Julieta.",
      ],
      blocked: false,
    });
  });
  it("with one of each speaks in singular", () => {
    const one = {
      ...ask,
      placed: { [DAY]: [CARLA, HUGO, TOMAS] },
    };
    expect(formationAskLines(one, F, [DAY]).lines).toEqual([
      "Ya tienen puesto ese día: Carla, Hugo y Tomás. Se le pregunta a Julieta.",
    ]);
    expect(
      formationAskLines({ ...ask, placed: { [DAY]: [CARLA] } }, F, [DAY])
        .lines[0],
    ).toMatch(/^Ya tiene puesto ese día: Carla\. Se les pregunta a/);
  });
  it("does not let it be sent when nobody is left to ask", () => {
    const all = {
      ...ask,
      placed: { [DAY]: [CARLA, HUGO, TOMAS, JULIETA] },
    };
    expect(formationAskLines(all, F, [DAY])).toEqual({
      lines: [
        "Ya tienen puesto ese día: Carla, Hugo, Tomás y Julieta. No hace falta preguntarles.",
      ],
      blocked: true,
    });
    // Another day without posts still has somebody to ask.
    expect(formationAskLines(all, F, [DAY, NEXT])).toEqual({
      lines: [
        "El 20/12 ya tienen puesto: Carla, Hugo, Tomás y Julieta. No hace falta preguntarles.",
      ],
      blocked: false,
    });
  });
  it("never says it asks who already answered or is away", () => {
    const answered = { ...ask, settled: { [DAY]: [TOMAS] } };
    expect(formationAskLines(answered, F, [DAY]).lines).toEqual([
      "Ya tienen puesto ese día: Carla y Hugo. Se le pregunta a Julieta.",
    ]);
  });
  it("says nothing without days, without posts or without a formation", () => {
    for (const [formation, dates] of [
      [F, []],
      [F, [NEXT]],
      ["", [DAY]],
    ] as const)
      expect(formationAskLines(ask, formation, [...dates])).toEqual({
        lines: [],
        blocked: false,
      });
  });
  it("looks for a free post only for the people who are asked", () => {
    expect(rolesToAsk(ask, F, DAY)).toEqual(["Guitarra", "Teclado"]);
    expect(rolesToAsk(ask, F, NEXT)).toHaveLength(4);
  });
});

type Row = Record<string, unknown>;
const row = (person: string, name: string, over: Row = {}) => ({
  person_id: person,
  name,
  date: DAY,
  answer: "pending",
  auto_absence: false,
  assigned: false,
  meeting_id: null,
  role_name: null,
  has_account: true,
  ...over,
});
const MEETING = uid(5);
const post = (person: string, role: string) => ({
  person_id: person,
  date: DAY,
  role_name: role,
});
const member = (personId: string, name: string, roleName: string) => ({
  personId,
  name,
  roleId: uid(90),
  roleName,
});
const screen = async (
  opts: {
    board?: Row[];
    /** What became of the asked days, as `team_asked_days` tells it. */
    changed?: Row[];
    posts?: Row[];
    formation?: boolean;
    ok?: string;
    error?: string;
    day?: string;
  } = {},
) => {
  const tables: Record<string, unknown> = {
    profiles: { person_id: ME },
  };
  const element = await TeamAvailability({
    access: {
      orgId: "o",
      user: { id: "u" },
      client: {
        rpc: async (name: string) => ({
          error: null,
          data:
            name === "list_askable_teams"
              ? [{ teamId: T, name: "Música" }]
              : name === "team_availability"
                ? (opts.board ?? [])
                : name === "team_day_posts"
                  ? (opts.posts ?? [])
                  : name === "team_asked_days"
                    ? (opts.changed ?? [])
                    : [],
        }),
        from: (table: string) => {
          const c: Record<string, unknown> = {};
          for (const k of [
            "select",
            "eq",
            "is",
            "in",
            "order",
            "gte",
            "not",
            "limit",
            "maybeSingle",
          ])
            c[k] = () => c;
          c.then = (done: (v: unknown) => unknown) =>
            Promise.resolve({ data: tables[table] ?? [], error: null }).then(
              done,
            );
          return c;
        },
      },
    } as never,
    formations: opts.formation
      ? [
          {
            id: F,
            name: "Banda",
            members: [
              member(CARLA, "Carla", "Voz"),
              member(ME, "Marta", "Bajo"),
            ],
          },
        ]
      : [],
    titled: true,
    ok: opts.ok,
    error: opts.error,
    day: opts.day,
  });
  const { prelude } = await prerender(element);
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};

describe("one card with two options", () => {
  const checked = (html: string) =>
    html.match(/name="ask-kind" checked="" value="(\w+)"/)?.[1];

  it("is a named group that starts on «Días puntuales»", async () => {
    const html = await screen();
    expect(html).toContain(
      '<h2 id="ask-title">¿Qué querés preguntar?</h2><div class="segmented ask-kind" role="radiogroup" aria-labelledby="ask-title">',
    );
    expect(html).toContain("<span>Días puntuales</span>");
    expect(html).toContain("<span>Un mes entero</span>");
    expect(checked(html)).toBe("dias");
    expect(html.match(/<section/g)).toHaveLength(1);
  });

  it("the answer of «Pedir días» comes back to its own option", async () => {
    expect(checked(await screen({ ok: "dias-4" }))).toBe("mes");
    expect(checked(await screen({ error: "dias-repetido" }))).toBe("mes");
    expect(checked(await screen({ ok: "consultada" }))).toBe("dias");
  });

  it("asks a formation from the same card, with the whole team first", async () => {
    const html = await screen({ formation: true });
    expect(html).toContain("<legend>¿A quién?</legend>");
    expect(html).toMatch(
      /name="formation" checked="" value=""\/>Todo el equipo/,
    );
    expect(html).toContain(`value="${F}"/>Banda · 2 personas`);
    expect(html).not.toContain("Consultar a esta formación");
    expect(await screen()).not.toContain("¿A quién?");
  });

  it("a day in the link comes chosen, also when it is not a Sunday", async () => {
    const html = await screen({ board: [row(CARLA, "Carla")], day: DAY });
    expect(html).toMatch(/name="dates" checked="" value="2099-12-20"/);
    expect(html).toMatch(/<details class="ask-fold" open="">/);
    expect(await screen({ day: "2020-01-05" })).not.toContain("2020-01-05");
    expect(await screen({ day: "x" })).not.toContain('checked="" value="x"');
  });
});

describe("the result by date", () => {
  const board = [row(CARLA, "Carla", { assigned: true }), row(TOMAS, "Tomás")];

  it("shows whoever has a post with it, not as «Sin responder»", async () => {
    const html = await screen({ board, posts: [post(CARLA, "Voz")] });
    expect(html).toContain("<h3>Con puesto</h3><p>Carla (Voz)</p>");
    expect(html).toContain("<h3>Sin responder</h3><p>Tomás</p>");
    expect(html).toContain("1 con puesto<");
    expect(html).toContain("1 sin responder<");
    expect(html).toContain("Falta responder: Tomás");
  });

  it("names both posts of whoever has two", async () => {
    const html = await screen({
      board,
      posts: [post(CARLA, "Bajo"), post(CARLA, "Voz")],
    });
    expect(html).toContain("<p>Carla (Bajo y Voz)</p>");
  });

  it("without the post's name still does not say they did not answer", async () => {
    const html = await screen({ board: [board[0]] });
    expect(html).toContain("<h3>Con puesto</h3><p>Carla</p>");
    expect(html).not.toContain("Sin responder");
    expect(html).not.toContain("Recordarles");
  });

  it("marks a cancelled meeting and stops reminding for it", async () => {
    const html = await screen({
      board: [row(TOMAS, "Tomás", { meeting_id: MEETING })],
      changed: [{ date: DAY, change: "cancelled", moved_to: null }],
    });
    expect(html).toContain("Reunión cancelada. No hace falta.");
    expect(html).not.toContain("Recordarles");
    expect(html).not.toContain("Preguntar quién puede");
  });

  it("marks a moved meeting and offers to ask for its new day", async () => {
    const board = [
      row(TOMAS, "Tomás", { date: "2099-12-13" }),
      row(TOMAS, "Tomás", { meeting_id: MEETING, answer: "can" }),
    ];
    const changed = [{ date: DAY, change: "moved", moved_to: NEXT }];
    const html = await screen({ board, changed });
    expect(html).toContain("Cambió el día. Todavía no preguntaste.");
    expect(html).toContain("Ahora es el dom 27 dic.");
    expect(html).toContain(
      `href="/mi-area/equipo?tab=disponibilidad&amp;equipo=${T}&amp;dia=${NEXT}#preguntar">Preguntar quién puede<`,
    );
    // The «puedo» was for the old day: nobody is assigned from it.
    expect(html).not.toContain("Falta el puesto");
    // It is the date that opens.
    expect(html).toMatch(new RegExp(`open=""><summary id="fecha-${DAY}"`));
    const again = await screen({
      board: [...board, row(TOMAS, "Tomás", { date: NEXT })],
      changed,
    });
    expect(again).toContain("Cambió el día.<");
    expect(again).not.toContain("Todavía no preguntaste");
    expect(again).not.toContain("Preguntar quién puede");
  });
});

describe("each answer next to its button, with questions already sent", () => {
  const board = [row(TOMAS, "Tomás")];
  const place = async (
    params: { ok?: string; error?: string },
    text: string,
  ) => {
    const html = await screen({ board, ...params });
    expect(html.split(text)).toHaveLength(2);
    const at = html.indexOf(text);
    return {
      open: /<details class="ask-fold" open/.test(html),
      where:
        at < html.indexOf('id="pedir-dias"')
          ? "days"
          : at < html.indexOf("</section>")
            ? "month"
            : at < html.indexOf(`id="fecha-${DAY}"`)
              ? "over the results"
              : at > html.indexOf("Recordarles")
                ? "reminder"
                : "lost",
    };
  };
  it("the question, the month and the reminder", async () => {
    expect(await place({ ok: "consultada" }, "Consulta enviada.")).toEqual({
      open: false,
      where: "over the results",
    });
    expect(await place({ error: "fechas" }, "Elegí al menos una")).toEqual({
      open: true,
      where: "days",
    });
    expect(
      await place({ error: "nadie" }, "Todas esas personas ya tienen puesto."),
    ).toEqual({ open: true, where: "days" });
    expect(await place({ ok: "dias-2" }, "Pedido enviado")).toEqual({
      open: true,
      where: "month",
    });
    expect(await place({ ok: "reenviada-1" }, "Recordatorio enviado")).toEqual({
      open: false,
      where: "reminder",
    });
    expect(
      await place({ error: "recordar-permiso" }, "No tenés permiso"),
    ).toEqual({ open: false, where: "reminder" });
  });
});
