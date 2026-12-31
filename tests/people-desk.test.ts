import { describe, expect, it, vi } from "vitest";
import {
  contactLinks,
  functionNames,
  lastServedByPerson,
  personDates,
  responsibility,
} from "../src/lib/people-desk";
import { accountFlag } from "../src/lib/directory-presentation";
import { loadPeopleList, loadPersonPanel } from "../src/lib/people-desk-load";

vi.mock("server-only", () => ({}));

describe("contact links", () => {
  it("opens WhatsApp only for a number that is already international", () => {
    expect(contactLinks("+54 9 11 5555-0101", null)?.whatsapp).toBe(
      "https://wa.me/5491155550101",
    );
    expect(contactLinks("0054 9 11 5555 0101", null)?.whatsapp).toBe(
      "https://wa.me/5491155550101",
    );
    expect(contactLinks("011 15-5555-0101", null)).toMatchObject({
      whatsapp: null,
      tel: "tel:0111555550101",
    });
  });
  it("offers mail when there is an address and nothing without either", () => {
    expect(contactLinks(null, "ana@example.test")?.mail).toBe(
      "mailto:ana@example.test",
    );
    expect(contactLinks(null, null)).toBeNull();
    expect(contactLinks("sin número", null)).toBeNull();
  });
});

it("takes the latest date of any readable team and nothing for the others", () => {
  const served = new Map([
    [
      "music",
      { lastServed: new Map([["a", "2026-12-06"]]), recent: new Map() },
    ],
    [
      "sound",
      { lastServed: new Map([["a", "2026-12-20"]]), recent: new Map() },
    ],
  ]);
  expect(lastServedByPerson(served, ["a", "b"])).toEqual({
    a: "2026-12-20",
    b: null,
  });
});

it("counts the meetings of this month and lists the next ones with their state", () => {
  const meeting = (
    id: string,
    date: string,
    statuses: string[],
    status = "published",
  ) => ({
    id,
    date,
    title: id,
    status,
    assignments: statuses.map((s) => ({ status: s })),
  });
  expect(
    personDates(
      [
        meeting("nov", "2026-11-29", ["confirmed"]),
        meeting("dec", "2026-12-06", ["confirmed", "confirmed"]),
        meeting("declined", "2026-12-13", ["unavailable"]),
        meeting("last", "2026-12-27", ["confirmed"]),
        meeting("off", "2027-01-03", ["confirmed"], "cancelled"),
        meeting("next", "2027-01-10", ["confirmed", "pending"]),
      ],
      "2026-12-31",
    ),
  ).toEqual({
    times: 2,
    last: "2026-12-27",
    upcoming: [
      { id: "next", date: "2027-01-10", title: "next", status: "pending" },
    ],
  });
});

it("reads functions and responsibility out of the directory labels", () => {
  const roles = ["Voz", "Responsable · Música", "Admin"];
  expect(functionNames(roles)).toEqual(["Voz"]);
  expect(responsibility(roles)).toEqual({
    lead: "Responsable de Música",
    permissions: ["Admin", "Responsable de equipo"],
  });
  expect(responsibility(["Voz"])).toEqual({ lead: null, permissions: [] });
});

it("names only an account that is not normal", () => {
  expect(accountFlag("Cuenta aprobada")).toBeNull();
  expect(accountFlag(null)).toBeNull();
  expect(accountFlag("Sin cuenta vinculada")).toBe("Sin cuenta");
  expect(accountFlag("Cuenta suspendida")).toBe("Suspendida");
});

// A client that answers like the database: each table gives what RLS would.
function client(
  tables: Record<string, unknown[]>,
  rpcs: Record<string, (args: Record<string, unknown>) => unknown> = {},
  errors: (args: Record<string, unknown>) => boolean = () => false,
) {
  const asked: string[] = [];
  const from = (table: string) => {
    asked.push(table);
    let single = false;
    const query: object = new Proxy(
      {},
      {
        get(_target, key) {
          if (key === "then")
            return (done: (value: unknown) => unknown) => {
              const rows = tables[table] ?? [];
              return Promise.resolve({
                data: single ? (rows[0] ?? null) : rows,
                error: null,
              }).then(done);
            };
          return () => {
            if (key === "maybeSingle") single = true;
            return query;
          };
        },
      },
    );
    return query;
  };
  const rpc = async (name: string, args: Record<string, unknown>) => ({
    data: rpcs[name]?.(args) ?? false,
    error: errors(args) ? { message: "boom" } : null,
  });
  const access = { client: { from, rpc }, orgId: "o", user: { id: "u" } };
  return {
    asked,
    access: access as unknown as Parameters<typeof loadPeopleList>[0],
  };
}
const tables = {
  teams: [
    { id: "music", active: true },
    { id: "sound", active: true },
  ],
  team_memberships: [
    { id: "1", team_id: "music", person_id: "a" },
    { id: "2", team_id: "sound", person_id: "b" },
  ],
  profiles: [],
  people: [{ id: "a" }],
  person_contacts: [],
  meetings: [],
};
const day = "2026-12-31";

describe("reads", () => {
  it("has no «Última vez» for a reader who staffs no team", async () => {
    const fake = client(tables);
    expect((await loadPeopleList(fake.access, day)).last).toBeNull();
    expect(fake.asked).not.toContain("meetings");
  });
  it("answers only for members of the teams the reader staffs", async () => {
    const fake = client(tables, {
      has_permission: (args) => args.p_team === "music",
    });
    expect((await loadPeopleList(fake.access, day)).last).toEqual({ a: null });
  });
  it("counts a team only when the reader reads all of it", async () => {
    const fake = client(tables, {
      has_permission: (args) =>
        args.p_permission === "read_people" && args.p_team === "music",
    });
    expect((await loadPeopleList(fake.access, day)).counts).toEqual({
      music: 1,
    });
  });
  it("fails, instead of hiding a figure, when a permission cannot be read", async () => {
    const fake = client(
      tables,
      {},
      (args) => args.p_team === "sound" && args.p_permission === "read_people",
    );
    await expect(loadPeopleList(fake.access, day)).rejects.toThrow();
  });
  it("says the dates are only of the reader's teams when the person is in others", async () => {
    const both = {
      ...tables,
      team_memberships: [
        { id: "1", team_id: "music", person_id: "a" },
        { id: "2", team_id: "sound", person_id: "a" },
      ],
    };
    const some = client(both, {
      can_view_people: () => true,
      has_permission: (args) => args.p_team === "music",
    });
    expect((await loadPersonPanel(some.access, "a", day))?.dates).toMatchObject(
      { partial: true },
    );
    expect((await loadPeopleList(some.access, day)).partial).toEqual(["a"]);
    const all = client(both, {
      can_view_people: () => true,
      has_permission: () => true,
    });
    expect((await loadPersonPanel(all.access, "a", day))?.dates).toMatchObject({
      partial: false,
    });
    expect((await loadPeopleList(all.access, day)).partial).toEqual([]);
  });
  it("says it failed when the reader's own dates cannot be read", async () => {
    const own = { ...tables, profiles: [{ person_id: "a" }] };
    // The fake answers `false`, which is not a list of dates.
    const fake = client(own, { can_view_people: () => true });
    expect((await loadPeopleList(fake.access, day)).last).toEqual({
      a: "failed",
    });
    expect((await loadPersonPanel(fake.access, "a", day))?.dates).toBe(
      "failed",
    );
  });
  it("gives no panel to whoever cannot see people", async () => {
    const fake = client(tables);
    expect(await loadPersonPanel(fake.access, "a", day)).toBeNull();
    expect(fake.asked).not.toContain("person_contacts");
  });
  it("never reads the dates of a person the reader cannot see them for", async () => {
    // The fake answers every membership: the person is in teams nobody staffs.
    const fake = client(tables, { can_view_people: () => true });
    expect(await loadPersonPanel(fake.access, "a", day)).toEqual({
      contact: null,
      dates: null,
    });
    expect(fake.asked).not.toContain("meetings");
  });
});
