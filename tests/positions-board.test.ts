import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AssignPicker } from "../src/components/meeting/assign-picker";
import { type ApprovedAccess, loadPositionsBoard } from "@/lib/staffing/board";
import { dbErrorVariants } from "./helpers/db-error-variants";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
}));

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [MEETING, MUSIC, MEDIA, ANA] = [1, 2, 3, 4].map(uuid);
const DAY = "2099-10-20";
const team = (id: string, name: string) => ({
  id,
  name,
  configure: false,
  roles: [],
  people: [{ id: ANA, name: "Ana Ficticia" }],
  positions: [],
});

type Read = {
  data: unknown;
  error: { code?: string; message: string } | null;
};
const ok = (data: unknown): Read => ({ data, error: null });
const broken: Read = { data: null, error: { message: "timeout" } };
const forbidden: Read = {
  data: null,
  error: { code: "42501", message: "Forbidden" },
};
const answer = (value: string) => ok([{ person_id: ANA, answer: value }]);
const offer = ok([{ person_id: ANA, day: DAY }]);

function board({
  availability = {},
  offered = {},
  away = [],
  date = DAY,
  day = DAY,
  declined = ok([]),
  positions = [],
  service = ok([]),
  status = "draft",
  unreachable = ok([]),
  people,
  served = ok([]),
  asked = [],
}: {
  availability?: Record<string, Read>;
  offered?: Record<string, Read>;
  away?: unknown[];
  date?: string;
  day?: string;
  /** The «No puedo» answers given to posts of this meeting. */
  declined?: Read;
  positions?: unknown[];
  /** «¿Vos también vas a servir?» */
  service?: Read;
  status?: string;
  unreachable?: Read;
  /** The people of «Música», when Ana is not enough. */
  people?: { id: string; name: string }[];
  /** Earlier meetings with their confirmed posts, of every team. */
  served?: Read;
  /** Filled with the tables read, once per request sent. */
  asked?: string[];
}) {
  const query = (table: string, result: Read, whenDeclined = result) => {
    const chain: Record<string, unknown> = {
      then: (done: (value: Read) => unknown) => {
        asked.push(table);
        return Promise.resolve(result).then(done);
      },
    };
    for (const name of ["select", "eq", "in", "is", "gte", "lt", "lte"])
      chain[name] = () => chain;
    for (const name of ["order", "maybeSingle"]) chain[name] = () => chain;
    // The meeting on screen; the list of `meetings` is the one with who served.
    if (table === "meetings")
      chain.maybeSingle = () => query("meeting", ok({ date, status }));
    chain.eq = (column: string, value: unknown) =>
      column === "status" && value === "unavailable"
        ? query("declined", whenDeclined)
        : chain;
    chain.neq = (column: string, value: unknown) =>
      query(table, {
        ...result,
        data: Array.isArray(result.data)
          ? result.data.filter((row) => row[column] !== value)
          : result.data,
      });
    return chain;
  };
  const client = {
    rpc: async (name: string, args: { p_team: string }) => {
      if (name === "get_meeting_staffing")
        return ok({
          meetingId: MEETING,
          title: "Culto ficticio",
          version: 1,
          closed: false,
          teams: [
            {
              ...team(MUSIC, "Música"),
              ...(people && { people }),
              positions,
            },
            team(MEDIA, "Multimedia"),
          ],
        });
      if (name === "team_availability")
        return availability[args.p_team] ?? ok([]);
      if (name === "meeting_lead_service") return service;
      if (name === "unreachable_people") return unreachable;
      if (name === "team_offered_days") return offered[args.p_team] ?? ok([]);
      return ok([]);
    },
    from: (table: string) =>
      query(
        table,
        table === "person_unavailability"
          ? ok(away)
          : table === "meetings"
            ? served
            : ok([]),
        table === "assignments" ? declined : undefined,
      ),
  };
  const access = { client, orgId: uuid(9) } as unknown as ApprovedAccess;
  return loadPositionsBoard(access, MEETING, day).then((value) => value!);
}

const rows = (value: Awaited<ReturnType<typeof board>>, teamId: string) =>
  value
    .assignGroups(teamId, uuid(8))
    .map((g) => [g.title, g.people[0].detail.split(" · ")[0]]);
const ana = { id: ANA, name: "Ana Ficticia" };

// A read that starts at `assignments` checks who may see every row of the
// history before looking at the date, and there was one per team (26/12/2026).
// Now it is one for all of them, starting at the meetings of the period.
describe("loadPositionsBoard, who served before", () => {
  const past = (teamId: string, date: string, n: number) => ({
    id: uuid(n),
    date,
    assignments: [
      { person_id: ANA, meeting_required_positions: { team_id: teamId } },
    ],
  });

  it("asks once for every team and keeps each history in its team", async () => {
    const asked: string[] = [];
    const value = await board({
      asked,
      served: ok([
        past(MUSIC, "2099-10-04", 20),
        past(MUSIC, "2099-10-11", 21),
        past(MEDIA, "2099-08-02", 22),
      ]),
    });
    expect(asked.filter((table) => table === "meetings")).toHaveLength(1);
    // Asked from `assignments`, every one ever made is checked first.
    expect(asked).not.toContain("assignments");
    const detail = (teamId: string) =>
      value.assignGroups(teamId, uuid(8))[0].people[0].detail;
    expect(detail(MUSIC)).toMatch(/11.*2 veces este mes/);
    expect(detail(MEDIA)).toMatch(/2.*0 veces este mes/);
  });

  it("leaves out the meetings that were cancelled", async () => {
    const value = await board({
      served: ok([
        past(MUSIC, "2099-10-04", 20),
        { ...past(MUSIC, "2099-10-11", 21), status: "cancelled" },
      ]),
    });
    expect(value.assignGroups(MUSIC, uuid(8))[0].people[0].detail).toMatch(
      /4.*1 vez este mes/,
    );
  });

  it("says nothing about the past when that read fails", async () => {
    const value = await board({ served: broken });
    expect(value.assignGroups(MUSIC, uuid(8))[0].people[0].detail).toBe("");
  });
});

describe("loadPositionsBoard availability by team", () => {
  it("keeps «puedo» inside the team that was answered", async () => {
    const value = await board({ availability: { [MUSIC]: answer("can") } });
    expect(rows(value, MUSIC)).toEqual([["Pueden", "Dijo que puede"]]);
    expect(rows(value, MEDIA)).toEqual([["Equipo", "0 veces este mes"]]);
    expect(value.personLabel(ana, MUSIC)).toBe("Ana Ficticia · disponible");
    expect(value.personLabel(ana, MEDIA)).toBe("Ana Ficticia");
    expect(value.personLabel(ana, null)).toBe("Ana Ficticia");
  });

  it("does not turn a «no puedo» into «puedo» from another team", async () => {
    const value = await board({
      availability: {
        [MUSIC]: answer("can"),
        [MEDIA]: answer("cannot"),
      },
    });
    expect(rows(value, MEDIA)).toEqual([["No pueden", "Dijo que no puede"]]);
    expect(value.personLabel(ana, MEDIA)).toBe(
      "Ana Ficticia · dijo que no puede",
    );
  });

  it("lets «no puedo» win over an offered day", async () => {
    const value = await board({
      availability: { [MEDIA]: answer("cannot") },
      offered: { [MEDIA]: offer },
    });
    expect(rows(value, MEDIA)).toEqual([["No pueden", "Dijo que no puede"]]);
    expect(rows(value, MUSIC)).toEqual([["Equipo", "0 veces este mes"]]);
  });

  it("lets an absence win over «puedo»", async () => {
    const value = await board({
      availability: { [MUSIC]: answer("can") },
      away: [{ person_id: ANA, starts_on: DAY, ends_on: DAY }],
    });
    expect(rows(value, MUSIC)).toEqual([["No pueden", "Cargó una ausencia"]]);
    expect(value.personLabel(ana, MUSIC)).toBe(
      "Ana Ficticia · no disponible ese día",
    );
  });

  it("says one team could not be read and leaves the other as it is", async () => {
    const value = await board({
      availability: { [MUSIC]: answer("can"), [MEDIA]: broken },
      offered: { [MEDIA]: offer },
    });
    expect(value.unchecked(MEDIA)).toBe(true);
    expect(value.unchecked(MUSIC)).toBe(false);
    expect(value.nobodyAsked(MEDIA)).toBe(false);
    expect(rows(value, MEDIA)).toEqual([["Equipo", "0 veces este mes"]]);
    expect(rows(value, MUSIC)).toEqual([["Pueden", "Dijo que puede"]]);
  });

  it("claims no «Sin respuesta» when only the offered days fail", async () => {
    const value = await board({
      availability: { [MUSIC]: answer("cannot") },
      offered: { [MUSIC]: broken },
    });
    expect(value.unchecked(MUSIC)).toBe(true);
    expect(rows(value, MUSIC)).toEqual([["Equipo", "Dijo que no puede"]]);
  });

  it("does not offer a retry to whoever may not ask that team", async () => {
    const value = await board({
      availability: { [MUSIC]: forbidden },
      offered: { [MUSIC]: forbidden },
    });
    expect(value.unchecked(MUSIC)).toBe(false);
    expect(value.nobodyAsked(MUSIC)).toBe(false);
    expect(value.assignGroups(MUSIC, uuid(8))[0].title).toBe("Equipo");
    expect(
      value.assignGroups(MUSIC, uuid(8))[0].people[0].confirms,
    ).toBeUndefined();
  });

  it("promises the confirmation only when the published day matches", async () => {
    const confirms = async (over: Parameters<typeof board>[0]) =>
      (
        await board({ availability: { [MUSIC]: answer("can") }, ...over })
      ).assignGroups(MUSIC, uuid(8))[0].people[0].confirms;
    expect(await confirms({})).toBe(true);
    expect(await confirms({ date: "2099-10-13" })).toBe(false);
  });
});

describe("who already said «No puedo» to a post of this meeting", () => {
  const AT = "2099-10-01T12:00:00+00:00";
  const said = (events: unknown[] = []) =>
    ok([
      {
        person_id: ANA,
        responded_at: AT,
        meeting_required_positions: { team_id: MUSIC },
        assignment_events: events,
      },
    ]);

  it("marks them in that team only, even when nobody was asked about the day", async () => {
    const value = await board({ declined: said() });
    expect(rows(value, MUSIC)).toEqual([["Equipo", "Dijo que no puede"]]);
    expect(rows(value, MEDIA)).toEqual([["Equipo", "0 veces este mes"]]);
    expect(value.personLabel(ana, MUSIC)).toBe(
      "Ana Ficticia · dijo que no puede",
    );
  });

  it("wins over a «puedo» given before for the day", async () => {
    const value = await board({
      availability: { [MUSIC]: answer("can") },
      declined: said(),
    });
    expect(rows(value, MUSIC)).toEqual([["No pueden", "Dijo que no puede"]]);
  });

  it("leaves out who was taken out of a team: that is not their answer", async () => {
    const value = await board({
      declined: said([{ event: "removed_from_team", at: AT }]),
    });
    expect(rows(value, MUSIC)).toEqual([["Equipo", "0 veces este mes"]]);
  });

  it("leaves out who holds another post of the meeting", async () => {
    const value = await board({
      declined: said(),
      positions: [
        {
          id: uuid(20),
          role: "Bajo",
          index: 1,
          priority: "required",
          assignment: {
            id: uuid(22),
            personId: ANA,
            personName: "Ana Ficticia",
            status: "confirmed",
            respondedAt: AT,
          },
          history: [],
        },
      ],
    });
    expect(rows(value, MUSIC)[0][1]).not.toBe("Dijo que no puede");
  });

  it("says it could not check when that reading fails", async () => {
    const value = await board({ declined: broken });
    expect(value.unchecked(MUSIC)).toBe(true);
  });
});

it("shows the failed reading with a retry over the plain team list", () => {
  const groups = [
    {
      title: "Equipo" as const,
      people: [{ id: ANA, name: "Ana Ficticia", detail: "", away: false }],
    },
  ];
  const html = (unchecked: boolean) =>
    renderToStaticMarkup(
      createElement(AssignPicker, { groups, idPrefix: "p", unchecked }),
    );
  expect(html(true)).toContain("Disponibilidad sin comprobar");
  expect(html(true)).toContain("No pudimos leer quién puede ese día.");
  expect(html(true)).toContain("Reintentar");
  expect(html(false)).not.toContain("Reintentar");
});

// PR C, grupo 3: «sin permiso» se lee por código (42501) y no solo por texto.
describe("sin permiso por código o por texto", () => {
  for (const { label, error } of dbErrorVariants("forbidden"))
    it(`${label}: no ofrece reintentar a quien no puede consultar el equipo`, async () => {
      const denied: Read = { data: null, error };
      const value = await board({
        availability: { [MUSIC]: denied },
        offered: { [MUSIC]: denied },
      });
      expect(value.unchecked(MUSIC)).toBe(false);
      expect(value.nobodyAsked(MUSIC)).toBe(false);
    });
  it("un error ajeno sí deja el equipo sin comprobar", async () => {
    const value = await board({
      availability: {
        [MUSIC]: { data: null, error: { code: "XX000", message: "boom" } },
      },
    });
    expect(value.unchecked(MUSIC)).toBe(true);
  });
});

describe("«¿Vos también vas a servir?»", () => {
  const lead = (serves: boolean | null, ask = true, day = DAY) =>
    ok([{ team_id: MUSIC, person_id: ANA, serves, ask, day }]);

  it("el «Sí» para la reunión vale más que un «no puedo» anterior, y solo para su fecha", async () => {
    const availability = { [MUSIC]: answer("cannot") };
    expect(
      rows(await board({ service: lead(true), availability }), MUSIC),
    ).toEqual([["Pueden", "Dijo que puede"]]);
    expect(
      rows(
        await board({ service: lead(true, true, "2099-10-27"), availability }),
        MUSIC,
      ),
    ).toEqual([["No pueden", "Dijo que no puede"]]);
  });

  it("el «No» oculta también donde la pantalla mira otra fecha de la reunión", async () => {
    const value = await board({ service: lead(false, true, "2099-10-27") });
    expect(value.assignGroups(MUSIC, uuid(8))).toEqual([]);
  });

  it("«Sí»: figura entre quienes pueden, como «(vos)», solo en ese equipo", async () => {
    const value = await board({ service: lead(true) });
    const [group] = value.assignGroups(MUSIC, uuid(8));
    expect(group.people[0]).toMatchObject({
      name: "Ana Ficticia (vos)",
      confirms: true,
    });
    expect(group.people[0].detail).toContain("Dijo que puede");
    expect(rows(value, MEDIA)).toEqual([["Equipo", "0 veces este mes"]]);
  });

  it("«No»: no se ofrece en ese equipo, ni en la ficha de la actividad", async () => {
    const value = await board({
      service: lead(false),
      availability: { [MUSIC]: answer("can") },
    });
    expect(value.assignGroups(MUSIC, uuid(8))).toEqual([]);
    expect(value.pickerTeams()[0].groups).toEqual([]);
    expect(value.assignGroups(MEDIA, uuid(8))).toHaveLength(1);
  });

  it("sin contestar no cambia la lista; lo de otra persona no se pregunta", async () => {
    const value = await board({ service: lead(null) });
    expect(rows(value, MUSIC)).toEqual([["Equipo", "0 veces este mes"]]);
    expect(value.ownService(MUSIC)).toMatchObject({ serves: null });
    expect(value.ownService(MEDIA)).toBeUndefined();
    expect(
      (await board({ service: lead(null, false) })).ownService(MUSIC),
    ).toBeUndefined();
  });

  it("una ausencia cargada gana sobre el «Sí», y una lectura fallida no oculta a nadie", async () => {
    const away = [{ person_id: ANA, starts_on: DAY, ends_on: DAY }];
    expect(rows(await board({ service: lead(true), away }), MUSIC)).toEqual([
      ["Equipo", "Cargó una ausencia"],
    ]);
    expect(rows(await board({ service: broken }), MUSIC)).toHaveLength(1);
  });
});

// S14 + S15: people no notice can reach, asked about the day or not.
describe("loadPositionsBoard people without a reachable account", () => {
  const [BETO, CARO] = [5, 6].map(uuid);
  const people = [
    { id: ANA, name: "Ana Ficticia" },
    { id: BETO, name: "Beto Ficticio" },
    { id: CARO, name: "Caro Ficticia" },
  ];
  const unreachable = ok([
    { person_id: BETO, reason: "none" },
    { person_id: CARO, reason: "blocked" },
  ]);
  const asked = ok([
    {
      person_id: ANA,
      answer: "can",
      has_account: false,
      role_name: "Cámara",
    },
  ]);
  const offered = (value: Awaited<ReturnType<typeof board>>) =>
    value
      .assignGroups(MUSIC, uuid(8))
      .flatMap((g) => g.people.map((p) => p.id))
      .sort();

  it("also marks who was never asked, and does not offer blocked accounts", async () => {
    const value = await board({
      status: "published",
      people,
      unreachable,
      availability: { [MUSIC]: asked },
    });
    expect(value.withoutAccount(MUSIC)).toEqual(
      new Map([
        [ANA, "Cámara"],
        [BETO, null],
      ]),
    );
    expect(offered(value)).toEqual([ANA, BETO]);
  });

  it("does not offer blocked accounts in a draft, and tags nobody there", async () => {
    const value = await board({
      status: "draft",
      people,
      unreachable,
      availability: { [MUSIC]: asked },
    });
    expect(value.withoutAccount(MUSIC)).toEqual(new Map([[ANA, "Cámara"]]));
    expect(offered(value)).toEqual([ANA, BETO]);
  });

  it("stays as before with a failed read", async () => {
    const value = await board({
      status: "published",
      unreachable: broken,
      people,
      availability: { [MUSIC]: asked },
    });
    expect(value.withoutAccount(MUSIC)).toEqual(new Map([[ANA, "Cámara"]]));
    expect(offered(value)).toEqual([ANA, BETO, CARO]);
  });
});
