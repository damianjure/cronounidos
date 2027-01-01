import { describe, expect, it, vi } from "vitest";
import {
  gapTitle,
  inboxRows,
  pickInbox,
  replacements,
  splitReplacements,
  staffOutcome,
} from "@/lib/bandeja-desk";
import { loadGapDesk } from "@/lib/bandeja-desk-load";
import type { BandejaLoad } from "@/lib/bandeja-load";

const board = vi.hoisted(() => ({
  canAssign: true,
  blockPeople: [] as unknown[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/staffing/board", () => ({
  loadPositionsBoard: async () => ({
    view: {
      version: 1,
      closed: false,
      teams: [
        {
          id: "t1",
          name: "Música",
          canAssign: board.canAssign,
          positions: [
            {
              id: "pos",
              role: "Guitarra",
              priority: "required",
              assignment: {
                id: "as1",
                personName: "Tomás",
                status: "unavailable",
              },
            },
          ],
        },
      ],
    },
    blockPeople: board.blockPeople,
    assignGroups: () => [
      { title: "Pueden", people: [{ id: "a", name: "Ana", detail: "" }] },
    ],
    availability: () => "can",
    withoutAccount: () => new Set(),
    unchecked: () => false,
    nobodyAsked: () => false,
  }),
}));

const gap = {
  meetingId: "m1",
  teamId: "t1",
  teamName: "Música",
  title: "Ensayo",
  date: "2027-01-04",
  names: ["Tomás Benítez"],
};
const load = {
  meetings: [],
  proposals: [],
  availability: [],
  asks: [],
  offers: [],
  rehearsals: [],
  responsible: [],
  requests: [],
  feedback: [],
  reviews: [
    {
      meetingId: "m2",
      title: "Domingo completo",
      date: "2027-01-10",
      submittedAt: "2026-12-21T12:00:00Z",
      submittedBy: "Sofía Navarro",
      stale: false,
    },
  ],
  returned: [],
  people: [],
  accounts: [{ userId: "u1", personId: "p1", name: "Bruno Alta" }],
  accountReviews: [],
  gaps: [gap],
  stepDowns: [],
  swaps: [],
} as unknown as BandejaLoad;
const now = Date.parse("2026-12-31T12:00:00Z");

describe("the list of «Responder» on a computer", () => {
  it("has one row per thing, in the order of the list", () => {
    expect(
      inboxRows(load, now).map(({ key, title, detail }) => [
        key,
        title,
        detail,
      ]),
    ).toEqual([
      ["puesto-m1-t1", "Tomás Benítez no puede", "Ensayo · lun 4/1"],
      [
        "aprobar-m2",
        "Domingo completo",
        "Borrador para aprobar · Sofía Navarro",
      ],
      ["cuenta-u1", "Bruno Alta quiere entrar", "Cuenta por aprobar"],
    ]);
  });
  it("counts the days left to the date, and nothing without one", () => {
    expect(inboxRows(load, now).map((row) => row.days)).toEqual([
      4,
      10,
      undefined,
    ]);
  });
  it("names a hole by who cannot, who left or which post", () => {
    expect(gapTitle(gap)).toBe("Tomás Benítez no puede");
    expect(gapTitle({ ...gap, names: [], posts: ["Bajo"] })).toBe(
      "Sin cubrir: Bajo",
    );
    expect(gapTitle({ ...gap, names: [], left: ["Ana", "Beto"] })).toBe(
      "Ana, Beto dejaron el equipo",
    );
  });
});

describe("which one is open", () => {
  const keys = ["turno-m9", "puesto-m1-t1", "aprobar-m2"];
  it("follows the address, then an old anchor, then the linked meeting", () => {
    const link = { item: "aprobar-m2", anchor: "puesto-m1-t1", meeting: "m9" };
    expect(pickInbox(keys, link)).toBe("aprobar-m2");
    expect(pickInbox(keys, { ...link, item: null })).toBe("puesto-m1-t1");
    expect(pickInbox(keys, { meeting: "m9" })).toBe("turno-m9");
  });
  it("opens the first one when what was chosen is gone", () => {
    expect(pickInbox(keys, { item: "cuenta-u1" })).toBe("turno-m9");
    expect(pickInbox([], {})).toBe(null);
  });
});

describe("who can replace", () => {
  const person = (id: string, detail: string, away = false) => ({
    id,
    name: id,
    away,
    detail,
  });
  const groups = [
    {
      title: "Equipo" as const,
      people: [
        person("quiet", "0 veces este mes"),
        person("yes", "Dijo que puede · 2 veces este mes"),
        person(
          "busy",
          "Dijo que puede · 0 veces este mes · Ya tiene Voz en esta reunión",
        ),
        person("away", "Cargó una ausencia", true),
        person("no", "Dijo que no puede · 1 vez este mes"),
      ],
    },
  ];
  const states = {
    quiet: "none",
    yes: "can",
    busy: "can",
    away: "away",
    no: "cannot",
  } as const;
  const list = replacements(groups, (id) => states[id as keyof typeof states]);
  it("says the count only from one up and keeps the answer apart", () => {
    expect(list.map((c) => c.note)).toEqual([
      "",
      "2 veces este mes",
      "Ya tiene Voz en esta reunión",
      "",
      "1 vez este mes",
    ]);
  });
  it("shows the free who can, then the unanswered, and folds the rest", () => {
    const { first, rest } = splitReplacements(list);
    expect(first.map((c) => c.id)).toEqual(["yes", "quiet"]);
    expect(rest.map((c) => c.id)).toEqual(["busy", "away", "no"]);
  });
});

describe("what the assignment answered, without leaving the Bandeja", () => {
  it("says it saved, warns about a clash and repeats a refusal", () => {
    expect(staffOutcome("/cronograma/m1/personas?ok=1")).toEqual({
      done: "Asignado.",
    });
    expect(
      staffOutcome("/cronograma/m1/personas?ok=cruce&persona=a").done,
    ).toContain("otra reunión");
    expect(
      staffOutcome("/cronograma/m1/personas?error=conflicto").message,
    ).toBeTruthy();
  });
});

describe("one team's hole, read for the panel", () => {
  const refused = { message: "Forbidden", code: "42501" };
  const read = (error: { message: string; code?: string } | null) => {
    const meeting = { title: "Ensayo", date: "2027-01-04", status: "draft" };
    const client = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: meeting, error: null }),
          }),
        }),
      }),
      rpc: async () => ({ data: null, error }),
    };
    return loadGapDesk({ client } as never, "m1", "t1");
  };
  it("says the reason could not be read, not that there is none", async () => {
    expect((await read({ message: "timeout" }))?.posts[0].reasonFailed).toBe(
      true,
    );
    expect((await read(refused))?.posts[0].reasonFailed).toBe(false);
  });
  it("names who cannot do an activity without a post, and leaves who was replaced", async () => {
    const one = (id: string, personName: string, status: string) => ({
      id,
      personId: id,
      personName,
      teamId: "t1",
      roleName: "Alabanza",
      status,
    });
    board.blockPeople = [
      one("b1", "Ana Paz", "unavailable"),
      one("b2", "Beto Sol", "confirmed"),
    ];
    const desk = await read(refused);
    board.blockPeople = [];
    expect(desk?.direct).toEqual([
      { personName: "Ana Paz", activity: "Alabanza", leftTeam: false },
    ]);
    // The post keeps its own section, with who can take it.
    expect(desk?.posts.map((p) => p.personName)).toEqual(["Tomás"]);
  });
  it("offers nobody where the reader cannot assign", async () => {
    board.canAssign = false;
    const desk = await read(refused);
    expect(desk?.canAssign).toBe(false);
    expect(desk?.posts[0].candidates).toEqual([]);
    board.canAssign = true;
  });
});
