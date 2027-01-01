import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  requireAccess: vi.fn(),
  rpc: vi.fn(),
  calls: [] as string[],
  tables: {} as Record<string, { data: unknown; error: unknown }>,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  accessContext: m.access,
  requireAccess: m.requireAccess,
}));
import { GET } from "@/app/api/offline/snapshot/route";
import { loadAgenda } from "@/lib/agenda/server";
import { offlineSnapshot, projectAgenda } from "@/lib/offline/model";

const user = "20000000-0000-4000-8000-000000000001";
const meetingId = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
const mineRow = {
  assignment_id: "00000000-0000-4000-8000-000000000001",
  meeting_id: meetingId(1),
  title: "Domingo",
  starts_at: "2029-12-09T13:30:00+00:00",
  ends_at: "2029-12-09T15:00:00+00:00",
  team: "Media",
  role: "Cámaras",
  activity: null,
  status: "pending",
};
const revisionId = (n: number) => `30000000-0000-4000-8000-00000000000${n}`;
const song = (
  id: string,
  title: string,
  order: number,
  key: string | null,
) => ({
  sort_order: order,
  musical_key: key,
  songs: {
    id,
    title,
    artist: "Artista",
    spotify_url: null,
    youtube_url: null,
  },
});
const block = (n: number, order: number, extra: object = {}) => ({
  revision_id: revisionId(n),
  id: `row-${n}-${order}`,
  client_key: `b-${n}-${order}`,
  name: `Actividad ${order}`,
  duration_seconds: 600,
  kind: "normal",
  field_schema_snapshot: [],
  block_guests: [],
  teams: null,
  block_details: { notes: "Nota privada", custom_fields_json: {} },
  block_songs: [],
  block_announcements: [],
  block_messages: [],
  resource_links: [],
  block_assignment_links: [],
  block_subactivities: [],
  ...extra,
});
const meetingRow = (n: number) => ({
  id: meetingId(n),
  title: `Reunión ${n}`,
  status: "published",
  published_revision_id: revisionId(n) as string | null,
  draft_revision_id: null as string | null,
});
const revisionRow = (n: number) => ({
  id: revisionId(n),
  title: `Reunión ${n}`,
  scheduled_start: "2029-12-09T13:30:00+00:00",
  timezone: "America/Argentina/Buenos_Aires",
  local_date: "2029-12-09",
});
const ok = (data: unknown) => ({ data, error: null });
function seed(numbers: number[]) {
  m.tables = {
    meeting_list: ok(numbers.map((n) => ({ id: meetingId(n) }))),
    // Out of order on purpose: the list query decides the order.
    meetings: ok([...numbers].reverse().map(meetingRow)),
    meeting_revisions: ok(numbers.map(revisionRow)),
    meeting_blocks: ok(
      numbers.flatMap((n) => [
        block(n, 1, { kind: "header", duration_seconds: 0 }),
        block(n, 2, {
          block_songs: [
            song("s2", "Segunda", 2, null),
            song("s1", "Primera", 1, "G"),
          ],
        }),
        block(n, 3, { kind: "free" }),
      ]),
    ),
  };
}
// Applies only `.eq("id" | "revision_id")`: enough to serve loadAgenda one meeting.
function query(table: string) {
  const filters: [string, unknown][] = [];
  let single = false;
  const q: Record<string, unknown> = {
    then: (resolve: (v: unknown) => unknown) => {
      const result = m.tables[table] ?? ok(null);
      let rows = result.data;
      if (Array.isArray(rows))
        rows = (rows as Record<string, unknown>[]).filter((row) =>
          filters.every(([k, v]) => row[k] === undefined || row[k] === v),
        );
      return resolve({
        data: single ? ((rows as unknown[] | null)?.[0] ?? null) : rows,
        error: result.error,
      });
    },
    maybeSingle: () => ((single = true), q),
    eq: (k: string, v: unknown) => {
      if (k === "id" || k === "revision_id") filters.push([k, v]);
      return q;
    },
  };
  for (const k of ["select", "in", "gte", "order", "limit"]) q[k] = () => q;
  return q;
}
const approved = {
  state: "approved",
  orgId: "org",
  user: { id: user },
  profileComplete: true,
  client: {
    rpc: (name: string) => {
      m.calls.push(name);
      return m.rpc(name);
    },
    from: (table: string) => {
      m.calls.push(table);
      return query(table);
    },
  },
};
beforeEach(() => {
  vi.resetAllMocks();
  m.calls.length = 0;
  m.access.mockResolvedValue(approved);
  m.requireAccess.mockResolvedValue(approved);
  m.rpc.mockImplementation(async (name: string) =>
    // Outside that meeting's audience: no Setlist to read.
    name === "get_repertoire"
      ? { data: null, error: { code: "42501" } }
      : ok(name === "my_assignment_calendar" ? [mineRow] : []),
  );
  seed([1, 2]);
});
const get = () => GET();
const read = async () =>
  offlineSnapshot.parse(await (await get()).json()).meetings;

it("returns a private, uncached, schema-valid snapshot without notes", async () => {
  const response = await get();
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const text = await response.text();
  const snapshot = offlineSnapshot.parse(JSON.parse(text));
  expect(snapshot.userId).toBe(user);
  expect(snapshot.meetings).toHaveLength(2);
  expect(snapshot.mine).toHaveLength(1);
  expect(text).not.toContain("Nota privada");
});
it("keeps the programs when there are more than 100 assignments", async () => {
  const mine = Array.from({ length: 101 }, (_, i) => ({
    ...mineRow,
    assignment_id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
  }));
  m.rpc.mockImplementation(async (name: string) =>
    name === "my_assignment_calendar"
      ? ok(mine)
      : { data: null, error: { code: "42501" } },
  );
  const response = await get();
  expect(response.status).toBe(200);
  const snapshot = offlineSnapshot.parse(await response.json());
  expect(snapshot.mine).toHaveLength(101);
  expect(snapshot.meetings).toHaveLength(2);
});

it("reads three meetings with three queries in all and one Setlist each", async () => {
  seed([1, 2, 3]);
  expect(await read()).toHaveLength(3);
  expect(m.calls.sort()).toEqual([
    "get_repertoire",
    "get_repertoire",
    "get_repertoire",
    "meeting_blocks",
    "meeting_list",
    "meeting_revisions",
    "meetings",
    "my_assignment_calendar",
  ]);
});
it("saves the same program the agenda screen projects", async () => {
  seed([1]);
  const [saved] = await read();
  expect(saved).toEqual(projectAgenda(await loadAgenda(meetingId(1))));
  expect(saved.blocks.map((b) => [b.start, b.end, b.free])).toEqual([
    ["10:30", "10:40", false],
    ["10:40", "10:50", true],
  ]);
  expect(saved.blocks[0].songs.map((s) => s.title)).toEqual([
    "Primera (G)",
    "Segunda",
  ]);
});
it("keeps the order of the upcoming list", async () => {
  seed([2, 1, 3]);
  expect((await read()).map((meeting) => meeting.id)).toEqual([
    meetingId(2),
    meetingId(1),
    meetingId(3),
  ]);
});
it("skips meetings without a published revision", async () => {
  m.tables.meetings = ok([
    { ...meetingRow(1), published_revision_id: null },
    meetingRow(2),
  ]);
  expect((await read()).map((meeting) => meeting.id)).toEqual([meetingId(2)]);
});
it("leaves out only the meeting whose program cannot be read", async () => {
  m.tables.meeting_blocks = ok([block(1, 1), block(2, 1, { name: null })]);
  expect((await read()).map((meeting) => meeting.id)).toEqual([meetingId(1)]);
});
it.each(["meetings", "meeting_revisions", "meeting_blocks"])(
  "fails, so the last good copy stays, when %s cannot be read",
  async (table) => {
    m.tables[table] = { data: null, error: { message: "db" } };
    expect((await get()).status).toBe(500);
  },
);
it("saves no program while the profile is incomplete, as before", async () => {
  m.access.mockResolvedValue({ ...approved, profileComplete: false });
  expect(await read()).toEqual([]);
});
it("refuses without an approved session", async () => {
  m.access.mockResolvedValue({ state: "anonymous" });
  const response = await get();
  expect(response.status).toBe(401);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(m.calls).toEqual([]);
});
it("fails closed when the assignments or meeting list cannot be read", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "db" } });
  expect((await get()).status).toBe(500);
  m.rpc.mockResolvedValue(ok([mineRow]));
  m.tables.meeting_list = { data: null, error: { message: "db" } };
  expect((await get()).status).toBe(500);
});

it("binds an approved snapshot to a scoped, readable, non-authentication cookie", async () => {
  const response = await get();
  const snapshot = await response.json();
  const cookie = response.headers.get("set-cookie");
  expect(cookie).toContain(
    `crono-offline-identity-root=${encodeURIComponent(`${user}:${snapshot.syncedAt}`)}`,
  );
  expect(cookie).toContain("SameSite=strict");
  expect(cookie).toContain("Path=/");
  expect(cookie).not.toContain("HttpOnly");
});
it("revokes the offline grant when approval is lost", async () => {
  m.access.mockResolvedValue({ state: "pending" });
  const response = await get();
  expect(response.status).toBe(401);
  expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
});
