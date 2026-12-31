import { beforeEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  strips: vi.fn(),
  lists: [] as { data: unknown; error: unknown }[],
  filters: [] as unknown[][],
}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("@/lib/meeting-desk-load", () => ({ loadStrips: m.strips }));

import { addDays, monthCells, weekDays } from "@/lib/home-days";
import { loadHomeWeek } from "@/lib/home-week";
import { GET } from "@/app/api/inicio/semana/route";

const row = (id: string, date: string, status = "published") => ({
  id,
  title: `Reunión ${id}`,
  date,
  start_local_time: "10:00:00",
  status,
});
const ID = (n: number) => `1111111${n}-1111-4111-8111-111111111111`;
const post = (meetingId: string, status: string | null) => ({
  meetingId,
  teamId: ID(9),
  teamName: "Música",
  roleId: ID(8),
  roleName: "Voz",
  priority: "required",
  status,
});
const from = vi.fn(() => {
  const chain: Record<string, unknown> = {};
  for (const name of ["select", "eq", "in", "gte", "lte", "order"])
    chain[name] = vi.fn((...args: unknown[]) => {
      m.filters.push([name, ...args]);
      return chain;
    });
  chain.limit = vi.fn(async () => m.lists.shift());
  return chain;
});
const access = {
  state: "approved",
  orgId: "org",
  client: { from, rpc: m.rpc },
} as never;
const now = new Date("2026-12-31T15:00:00Z");

beforeEach(() => {
  vi.clearAllMocks();
  m.filters.length = 0;
  m.lists = [
    { data: [row(ID(1), "2027-01-03")], error: null },
    { data: [row(ID(2), "2027-01-10", "draft")], error: null },
  ];
  m.rpc.mockResolvedValue({ data: [], error: null });
  m.strips.mockResolvedValue({});
  m.access.mockResolvedValue(access);
});

it("counts days across the month and the year", () => {
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(weekDays("2026-12-31")).toEqual([
    "2026-12-31",
    "2027-01-01",
    "2027-01-02",
    "2027-01-03",
    "2027-01-04",
    "2027-01-05",
    "2027-01-06",
  ]);
});

it("the month starts on Monday, with blanks before the 1st", () => {
  // 1 January 2027 is a Friday; 1 February, a Monday.
  const january = monthCells("2027-01-10");
  expect(january.slice(0, 5)).toEqual([null, null, null, null, "2027-01-01"]);
  expect(january.at(-1)).toBe("2027-01-31");
  expect(monthCells("2027-02-14")).toHaveLength(28);
});

it("splits the seven days from the meetings after them, of the reader's church", async () => {
  m.rpc.mockResolvedValue({
    data: [post(ID(1), "confirmed"), post(ID(1), null)],
    error: null,
  });
  const read = await loadHomeWeek(access, now);
  expect(read?.week.map((x) => [x.id, x.state])).toEqual([
    [ID(1), "1 de 2 confirmados"],
  ]);
  expect(read?.later.map((x) => [x.id, x.state])).toEqual([
    [ID(2), "Borrador"],
  ]);
  expect(m.filters).toContainEqual(["gte", "date", "2026-12-31"]);
  expect(m.filters).toContainEqual(["lte", "date", "2027-01-06"]);
  expect(m.filters).toContainEqual(["gte", "date", "2027-01-07"]);
  expect(
    m.filters.filter(([name, key]) => name === "eq" && key === "org_id"),
  ).toEqual([
    ["eq", "org_id", "org"],
    ["eq", "org_id", "org"],
  ]);
});

it("somebody who cannot is said before the count", async () => {
  m.rpc.mockResolvedValue({
    data: [post(ID(1), "confirmed"), post(ID(1), "unavailable")],
    error: null,
  });
  expect((await loadHomeWeek(access, now))?.week[0].state).toBe("1 no puede");
});

it("a failed count is left out, never «Sin puestos»", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "x" } });
  expect((await loadHomeWeek(access, now))?.week[0].state).toBeNull();
  m.lists = [
    { data: [row(ID(1), "2027-01-03")], error: null },
    { data: [], error: null },
  ];
  m.rpc.mockResolvedValue({ data: [], error: null });
  expect((await loadHomeWeek(access, now))?.week[0].state).toBe("Sin puestos");
});

it("an unread list is an error and a lost session gives nothing", async () => {
  m.lists[0] = { data: null, error: { message: "x" } };
  expect((await GET()).status).toBe(503);
  m.access.mockResolvedValue({ state: "anonymous" });
  from.mockClear();
  expect((await GET()).status).toBe(401);
  expect(from).not.toHaveBeenCalled();
});

it("on a phone the week, the month and the band are neither drawn nor asked for", () => {
  const source = readFileSync("src/components/inicio/home-desk.tsx", "utf8");
  expect(source).toContain("useWide()");
  expect(source).not.toMatch(/matchMedia/);
});
