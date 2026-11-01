import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
  load: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("@/lib/agenda/server", () => ({ loadAgenda: m.load }));
import { GET } from "@/app/api/offline/snapshot/route";
import { offlineSnapshot } from "@/lib/offline/model";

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
const agenda = (n: number, draft = false) => ({
  meetingId: meetingId(n),
  title: `Reunión ${n}`,
  date: "2029-12-09",
  status: "published",
  draft,
  hasDraft: false,
  canEdit: true,
  blocks: [
    {
      id: "b",
      name: "Alabanza",
      start: "10:00",
      end: "10:10",
      durationSeconds: 600,
      people: [{ id: "p", name: "Ana Ficticia", role: "Líder" }],
      teams: [],
      sections: [
        {
          title: "Notas",
          items: [{ id: "n", title: "x", text: "Nota privada" }],
        },
        {
          title: "Canciones",
          items: [{ id: "s", title: "Canción", text: "Artista" }],
        },
      ],
    },
  ],
});
function query(result: unknown) {
  const q: Record<string, unknown> = {
    then: (r: (v: unknown) => unknown) => r(result),
  };
  for (const k of ["select", "eq", "gte", "order", "limit"]) q[k] = () => q;
  return q;
}
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: user },
    client: { rpc: m.rpc, from: m.from },
  });
  m.rpc.mockResolvedValue({ data: [mineRow], error: null });
  m.from.mockReturnValue(
    query({ data: [{ id: meetingId(1) }, { id: meetingId(2) }], error: null }),
  );
  m.load.mockImplementation(async (id: string) => agenda(Number(id.slice(-1))));
});
const get = () => GET();

it("returns a private, uncached, schema-valid snapshot without notes or people", async () => {
  const response = await get();
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const text = await response.text();
  const snapshot = offlineSnapshot.parse(JSON.parse(text));
  expect(snapshot.userId).toBe(user);
  expect(snapshot.meetings).toHaveLength(2);
  expect(snapshot.mine).toHaveLength(1);
  expect(text).not.toContain("Nota privada");
  expect(text).not.toContain("Ana Ficticia");
});
it("skips drafts and meetings that cannot be loaded", async () => {
  m.load.mockImplementation(async (id: string) => {
    if (id === meetingId(2)) throw new Error("NEXT_NOT_FOUND");
    return agenda(1, true);
  });
  const snapshot = offlineSnapshot.parse(await (await get()).json());
  expect(snapshot.meetings).toEqual([]);
});
it("refuses without an approved session", async () => {
  m.access.mockResolvedValue({ state: "anonymous" });
  const response = await get();
  expect(response.status).toBe(401);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(m.load).not.toHaveBeenCalled();
});
it("fails closed when the assignments or meeting list cannot be read", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "db" } });
  expect((await get()).status).toBe(500);
  m.rpc.mockResolvedValue({ data: [mineRow], error: null });
  m.from.mockReturnValue(query({ data: null, error: { message: "db" } }));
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
it("loads the meetings in parallel and keeps their order", async () => {
  m.from.mockReturnValue(
    query({
      data: [{ id: meetingId(1) }, { id: meetingId(2) }, { id: meetingId(3) }],
      error: null,
    }),
  );
  const started: string[] = [];
  const release = new Map<string, () => void>();
  m.load.mockImplementation(
    (id: string) =>
      new Promise((resolve) => {
        started.push(id);
        release.set(id, () => resolve(agenda(Number(id.slice(-1)))));
      }),
  );
  const response = get();
  // Every load starts before any of them finishes.
  await vi.waitFor(() => expect(started).toHaveLength(3));
  for (const id of [...started].reverse()) release.get(id)!();
  const snapshot = offlineSnapshot.parse(await (await response).json());
  expect(snapshot.meetings.map((meeting) => meeting.id)).toEqual([
    meetingId(1),
    meetingId(2),
    meetingId(3),
  ]);
});
it("keeps the other meetings when one fails while loading in parallel", async () => {
  m.from.mockReturnValue(
    query({
      data: [{ id: meetingId(1) }, { id: meetingId(2) }, { id: meetingId(3) }],
      error: null,
    }),
  );
  m.load.mockImplementation(async (id: string) => {
    if (id === meetingId(2)) throw new Error("NEXT_NOT_FOUND");
    return agenda(Number(id.slice(-1)));
  });
  const response = await get();
  expect(response.status).toBe(200);
  const snapshot = offlineSnapshot.parse(await response.json());
  expect(snapshot.meetings.map((meeting) => meeting.id)).toEqual([
    meetingId(1),
    meetingId(3),
  ]);
});
