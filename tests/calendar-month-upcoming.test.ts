// DECISIONS 26/12/2026: the month says what each day is (yours, another one,
// people missing, today) and what comes next is listed under it.
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/rehearsal-meeting", () => ({
  loadMyResponsibleTeams: async () => [],
}));
import { CalendarMonth, MonthNav } from "@/components/calendar/calendar-month";
import {
  byDateAndTime,
  monthRange,
  ownTurns,
  pastTurn,
  type CalendarMeeting,
} from "@/lib/calendar/model";
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({}),
}));
import Calendar from "../src/app/(interno)/calendario/page";

const TODAY = "2027-01-05";
const id = (n: number) =>
  `70000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const meeting = (n: number, date: string, over: object = {}) =>
  ({
    id: id(n),
    title: `Encuentro ${n}`,
    date,
    startLocalTime: "10:00",
    typeName: "Culto",
    typeColor: "#336699",
    total: 0,
    confirmed: 0,
    pending: 0,
    unavailable: 0,
    vacant: 0,
    criticalMissing: false,
    draft: false,
    hasDraftChanges: false,
    ...over,
  }) as CalendarMeeting;
const guitar = { post: "Guitarra", pending: false };
const render = (
  meetings: CalendarMeeting[],
  over: Partial<Parameters<typeof CalendarMonth>[0]> = {},
) =>
  renderToStaticMarkup(
    h(CalendarMonth, {
      meetings,
      range: monthRange("2027-01"),
      canCreate: false,
      today: TODAY,
      ...over,
    }),
  ).replaceAll("<!-- -->", "");
const cell = (html: string, day: string) =>
  html.split("<section").find((s) => s.includes(`aria-label="${day}"`)) ?? "";
const panel = (html: string) =>
  html.slice(html.indexOf('class="calendar-selected-day"'));
const words = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

describe("marks of the month", () => {
  const month = render([
    meeting(1, "2027-01-03"),
    meeting(2, "2027-01-06", { mine: guitar }),
    meeting(3, "2027-01-10", { mine: guitar, total: 13, confirmed: 5 }),
    meeting(4, "2027-01-10"),
    meeting(5, "2027-01-02", { total: 2, confirmed: 0 }),
  ]);
  it("marks today, and only today", () => {
    expect(month.match(/aria-current="date"/g)).toHaveLength(1);
    expect(cell(month, TODAY)).toContain('aria-current="date"');
  });
  it("paints the days that are yours and says so in words", () => {
    expect(cell(month, "2027-01-06")).toContain('data-mine="true"');
    expect(cell(month, "2027-01-06")).toMatch(/aria-label="[^"]*Te toca/);
    expect(cell(month, "2027-01-03")).not.toContain("data-mine");
    expect(cell(month, "2027-01-03")).not.toContain("Te toca");
  });
  it("paints every day with a meeting, yours or not", () => {
    for (const day of ["2027-01-03", "2027-01-06", "2027-01-10"])
      expect(cell(month, day)).toContain('data-busy="true"');
    expect(cell(month, "2027-01-04")).not.toContain("data-busy");
  });
  it("flags missing people from today on, only to who sees the coverage", () => {
    expect(cell(month, "2027-01-10")).toMatch(
      /class="calendar-day-missing"[^>]*>8</,
    );
    expect(cell(month, "2027-01-02")).not.toContain("calendar-day-missing");
    const plain = render(
      [meeting(3, "2027-01-10", { total: 13, confirmed: 5 })],
      { showCoverage: false },
    );
    expect(plain).not.toContain("calendar-day-missing");
    expect(words(plain)).not.toMatch(/Falta/);
  });
  it("the key explains only what the month shows", () => {
    const key = (html: string) =>
      words(html.match(/<ul class="calendar-key"[^]*?<\/ul>/)?.[0] ?? "");
    expect(key(month)).toBe("Te toca Hay reunión 2 Faltan 2 Hoy");
    expect(key(render([meeting(1, "2027-01-20")]))).toBe("Hay reunión Hoy");
    expect(
      key(render([meeting(1, "2027-01-20")], { today: "2026-12-26" })),
    ).toBe("Hay reunión");
  });
});

describe("under the month", () => {
  it("lists what comes next, from today, when no day is chosen", () => {
    const text = words(
      panel(
        render([
          meeting(1, "2027-01-03"),
          meeting(2, "2027-01-06", { mine: guitar, startLocalTime: "20:30" }),
          meeting(3, "2027-01-10", { total: 13, confirmed: 5 }),
        ]),
      ),
    );
    expect(text).toContain("Lo que sigue en enero");
    expect(text).not.toContain("Encuentro 1");
    expect(text).toContain("20:30 · Te toca: Guitarra");
    expect(text).toContain("10:00 · Faltan 8");
    expect(text).not.toContain("%");
  });
  it("shows five and leaves the rest behind «Ver las N»", () => {
    const html = panel(
      render(
        [6, 7, 8, 9, 10, 11, 12].map((d) =>
          meeting(d, `2027-01-${String(d).padStart(2, "0")}`),
        ),
      ),
    );
    const [before, after] = html.split("<details");
    expect(before.match(/class="tap-row"/g)).toHaveLength(5);
    expect(after).toContain("Ver las 7");
    expect(after.match(/class="tap-row"/g)).toHaveLength(2);
  });
  it("a month already past lists its meetings; an empty rest says so", () => {
    const past = words(
      panel(render([meeting(1, "2027-01-03")], { today: "2027-02-04" })),
    );
    expect(past).toContain("Reuniones de enero");
    expect(past).toContain("Encuentro 1");
    expect(words(panel(render([meeting(1, "2027-01-03")])))).toContain(
      "No quedan reuniones en enero",
    );
    expect(words(panel(render([])))).toContain("No hay reuniones en enero");
  });
  it("a chosen day says your turn, your answer and how many are missing", () => {
    const text = words(
      panel(
        render(
          [
            meeting(3, "2027-01-10", {
              mine: guitar,
              total: 13,
              confirmed: 5,
              criticalMissing: true,
            }),
            meeting(4, "2027-01-10", {
              mine: { post: null, pending: true },
              total: 1,
              startLocalTime: "23:30",
            }),
            meeting(5, "2027-01-10", { total: 2, confirmed: 2 }),
          ],
          { initialDay: "2027-01-10" },
        ),
      ),
    );
    expect(text).toContain("Domingo, 10 de enero");
    expect(text).toContain("Te toca: Guitarra · Confirmado");
    expect(text).toContain("Te toca · Sin responder");
    expect(text).toContain(
      "Faltan 8 de 13 confirmaciones · Falta un puesto crítico",
    );
    expect(text).toContain("Falta 1 confirmación");
    expect(text).toContain("Todo confirmado");
    expect(text).toContain("Ver lo que sigue");
  });
});

it("orders the meetings of a day by time; the one without time goes last", () => {
  const list = [
    meeting(1, "2027-01-01", { startLocalTime: "23:30" }),
    meeting(2, "2027-01-01", { startLocalTime: undefined }),
    meeting(3, "2027-01-01", { startLocalTime: "19:30" }),
    meeting(4, "2026-12-31", { startLocalTime: "23:59" }),
  ];
  expect([...list].sort(byDateAndTime).map((row) => row.id)).toEqual(
    [4, 3, 1, 2].map(id),
  );
});

it("keeps the filter when the month changes", () => {
  const nav = (filter: "all" | "team") =>
    renderToStaticMarkup(
      h(MonthNav, { previous: "2026-12", next: "2027-02", filter }),
    );
  expect(nav("team")).toContain(
    'href="/calendario?month=2027-02&amp;filtro=team"',
  );
  expect(nav("team")).toContain(
    'href="/calendario?month=2026-12&amp;filtro=team"',
  );
  expect(nav("team")).toContain('href="/calendario?filtro=team"');
  expect(nav("all")).not.toContain("filtro");
});

const assignment = (n: number, over: object = {}) => ({
  assignment_id: id(90 + n),
  meeting_id: id(n),
  title: "Encuentro",
  starts_at: "2099-01-10T13:00:00+00:00",
  ends_at: "2099-01-10T15:00:00+00:00",
  team: "Música",
  role: "Guitarra",
  activity: null,
  status: "confirmed",
  ...over,
});

it("reads the caller's turns; an unreadable answer is a failure, not «none»", () => {
  expect(ownTurns([assignment(2)])?.get(id(2))).toEqual({
    post: "Guitarra · Música",
    pending: false,
  });
  expect(
    ownTurns([assignment(2, { status: "unsure" })])?.get(id(2))?.pending,
  ).toBe(true);
  expect(ownTurns([assignment(2, { status: "unavailable" })])?.size).toBe(0);
  expect(ownTurns([])?.size).toBe(0);
  expect(ownTurns(null)).toBeNull();
});

// Owner, 26/12/2026: the month keeps what already finished and says which of
// those days were yours.
describe("finished meetings and your past days", () => {
  const over = {
    finished: true,
    total: 13,
    confirmed: 8,
    vacant: 5,
    criticalMissing: true,
  };
  it("the day says «Finalizada», with nothing left to complete", () => {
    const html = render([meeting(1, "2027-01-03", over)], {
      initialDay: "2027-01-03",
    });
    expect(words(panel(html))).toContain("Culto · Finalizada");
    expect(html).not.toMatch(/Falta|confirmaci|8 de 13|61%/);
    expect(cell(html, "2027-01-03")).not.toContain("data-coverage");
  });
  it("one finished today is not «lo que sigue» nor asks for people", () => {
    const html = render([
      meeting(1, TODAY, over),
      meeting(2, "2027-01-20", { title: "La próxima" }),
    ]);
    expect(panel(html)).toContain("La próxima");
    expect(panel(html)).not.toContain("Encuentro 1");
    expect(cell(html, TODAY)).toContain("Encuentro 1");
    expect(html).not.toContain("calendar-day-missing");
  });
  it("a day already over that was yours says «Te tocó», without an answer", () => {
    const mine = pastTurn({ served: { role: "Guitarra", team: "Música" } });
    const html = render([meeting(1, "2027-01-03", { ...over, mine })], {
      initialDay: "2027-01-03",
    });
    expect(cell(html, "2027-01-03")).toContain('data-mine="true"');
    expect(words(panel(html))).toContain("Te tocó: Guitarra · Música");
    expect(html).not.toMatch(/Te toca:|Confirmado|Sin responder/);
    expect(pastTurn({ served: null })).toBeUndefined();
    expect(pastTurn({})).toBeUndefined();
  });
  it("a month already over lists them", () => {
    const html = render([meeting(1, "2027-01-03", over)], {
      today: "2027-02-02",
    });
    expect(words(panel(html))).toContain("Reuniones de enero");
    expect(panel(html)).toContain("Encuentro 1");
  });
});

describe("the page", () => {
  const page = async (
    own: { data: unknown; error: unknown },
    month = "2099-01",
    over: object = {},
  ) => {
    const rows = [1, 2]
      .map((n) => meeting(n, `${month}-10`, over))
      .map((row, index) => ({
        ...row,
        startLocalTime: undefined,
        title: `R${index + 1}`,
      }));
    m.rpc.mockImplementation((name: string) =>
      Promise.resolve(
        name === "my_assignment_calendar"
          ? own
          : {
              data:
                name === "calendar_overview"
                  ? { meetings: rows, upcoming: [] }
                  : name === "can_view_coverage"
                    ? true
                    : null,
              error: null,
            },
      ),
    );
    const from = (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const method of ["select", "eq", "not"]) chain[method] = () => chain;
      chain.in = async () => ({
        data:
          table === "meeting_list"
            ? [
                { id: id(1), start_local_time: "23:30:00" },
                { id: id(2), start_local_time: "19:30:00" },
              ]
            : [],
        error: null,
      });
      return chain;
    };
    m.access.mockResolvedValue({
      state: "approved",
      orgId: "org",
      client: { rpc: m.rpc, from },
    });
    return renderToStaticMarkup(
      await Calendar({ searchParams: Promise.resolve({ month }) }),
    ).replaceAll("<!-- -->", "");
  };
  it("lists by time, marks what is yours and puts «Cobertura» after the month", async () => {
    const html = await page({ data: [assignment(2)], error: null });
    const list = panel(html);
    expect(list.indexOf("R2")).toBeLessThan(list.indexOf("R1"));
    expect(words(list)).toContain("Te toca: Guitarra · Música");
    expect(cell(html, "2099-01-10")).toContain('data-mine="true"');
    expect(html).not.toContain("No pudimos marcar");
  });
  it("marks the past days you served, as the calendar read tells it", async () => {
    const served = { role: null, team: null };
    const html = await page({ data: [], error: null }, "2026-01", {
      finished: true,
      served,
    });
    expect(cell(html, "2026-01-10")).toContain('data-mine="true"');
    expect(words(panel(html))).toContain("Te tocó");
    expect(html).not.toContain("No pudimos marcar");
  });
  it("says it when your turns cannot be read", async () => {
    const html = await page({ data: null, error: { message: "x" } });
    expect(html).toContain("No pudimos marcar cuáles te tocan");
    expect(html).toContain("R1");
  });
});

// Audit 29/12/2026: a meeting without posts never reads as confirmed.
describe("a meeting without required posts", () => {
  it.each([
    [false, "Sin puestos requeridos"],
    [true, "Sin puestos de tu equipo"],
  ])("own team %s: «%s», never «Todo confirmado»", (ownTeam, text) => {
    for (const date of ["2027-01-03", "2027-01-10"]) {
      const html = words(
        panel(render([meeting(1, date)], { ownTeam, initialDay: date })),
      );
      expect(html).toContain(text);
      expect(html).not.toContain("Todo confirmado");
    }
  });
});
