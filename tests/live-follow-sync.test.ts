// The follow view reads the live state straight from Supabase and only asks
// the server for the page again when something the page owns has changed.
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  effects: [] as (() => void | (() => void))[],
  setState: vi.fn(),
  refresh: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useEffect: (effect: () => void) => m.effects.push(effect),
  useRef: (value: unknown) => ({ current: value }),
  useState: (value: unknown) => [value, m.setState],
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: m.refresh }),
}));
vi.mock("@/lib/supabase/browser", () => ({
  browserClient: () => ({
    rpc: m.rpc,
    auth: { getSession: async () => ({ data: { session: null } }) },
    removeChannel: vi.fn(),
  }),
}));

import { useLiveFollowRefresh as startFollowing } from "@/components/live/use-live-follow-refresh";
import { followSource } from "@/lib/live/follow-source";
import { liveSnapshot, type LiveSnapshot } from "@/lib/live/model";

const uid = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ID = uid(1);
const mine = { blockIds: [uid(12)], fullName: "Luis Pérez" };
const block = (n: number, status: string, over = {}) => ({
  id: uid(n),
  name: `Actividad ${n}`,
  durationSeconds: 600,
  plannedStart: "2099-11-01T13:00:00Z",
  actualStart: status === "pending" ? null : "2099-11-01T13:00:00Z",
  actualEnd: status === "finished" ? "2099-11-01T13:05:00Z" : null,
  status,
  people: [{ name: "Ana", team: "Música", role: "Voz" }],
  ...over,
});
const snap = (over = {}) =>
  liveSnapshot.parse({
    meetingId: ID,
    title: "Domingo",
    revisionId: uid(2),
    timezone: "America/Argentina/Buenos_Aires",
    version: 3,
    canOperate: false,
    startedAt: "2099-11-01T13:00:00Z",
    closedAt: null,
    serverNow: "2099-11-01T13:05:00Z",
    status: "running",
    activeBlockId: uid(10),
    blocks: [block(10, "running"), block(11, "pending"), block(12, "pending")],
    ...over,
  });
// «Siguiente»: another activity of the same program is on.
const advanced = (over = {}) =>
  snap({
    version: 4,
    serverNow: "2099-11-01T13:06:00Z",
    activeBlockId: uid(11),
    blocks: [block(10, "finished"), block(11, "running"), block(12, "pending")],
    ...over,
  });

let listeners: Record<string, () => void>;
let cleanup: void | (() => void);
function follow(base: LiveSnapshot | null = snap()) {
  startFollowing(ID, true, base && followSource(base, mine, null));
  cleanup = m.effects.map((run) => run()).filter(Boolean)[0];
}
const answers = (snapshot: unknown) =>
  m.rpc.mockResolvedValue({ data: { snapshot }, error: null });
const poll = () => vi.advanceTimersByTimeAsync(10000);

beforeEach(() => {
  vi.useFakeTimers();
  m.effects.length = 0;
  for (const mock of [m.setState, m.refresh, m.rpc]) mock.mockReset();
  listeners = {};
  const target = {
    addEventListener: (name: string, run: () => void) =>
      (listeners[name] = run),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal("window", target);
  vi.stubGlobal("document", { ...target, visibilityState: "visible" });
});
afterEach(() => {
  cleanup?.();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("an advance of the program is read from Supabase, without asking for the page", async () => {
  answers(advanced());
  follow();
  await poll();
  expect(m.rpc).toHaveBeenCalledTimes(1);
  expect(m.rpc).toHaveBeenCalledWith("get_live_state", { p_meeting: ID });
  expect(m.setState).toHaveBeenCalledWith(
    expect.objectContaining({ version: 4, activeBlockId: uid(11) }),
  );
  expect(m.refresh).not.toHaveBeenCalled();
});

it.each([
  ["the meeting closes", advanced({ status: "finished", activeBlockId: null })],
  ["the program was published again", advanced({ revisionId: uid(3) })],
  ["the person may now operate", advanced({ canOperate: true })],
  [
    "someone else is assigned",
    advanced({
      blocks: [
        block(10, "finished"),
        block(11, "running", { people: [] }),
        block(12, "pending"),
      ],
    }),
  ],
  [
    "the person's own turn has begun",
    advanced({
      activeBlockId: uid(12),
      blocks: [
        block(10, "finished"),
        block(11, "finished"),
        block(12, "running"),
      ],
    }),
  ],
])("asks for the page once when %s", async (_what, next) => {
  answers(next);
  follow();
  await poll();
  expect(m.refresh).toHaveBeenCalledTimes(1);
});

it("the order in which people arrive is not a change", async () => {
  const two = [
    { name: "Ana", team: "Música", role: "Voz" },
    { name: "Luis", team: "Música", role: "Guitarra" },
  ];
  const blocks = (people: unknown[]) => [block(10, "running", { people })];
  answers(snap({ blocks: blocks([...two].reverse()) }));
  follow(snap({ blocks: blocks(two) }));
  await poll();
  expect(m.refresh).not.toHaveBeenCalled();
});

it("asks for the page when the live can no longer be read (access removed)", async () => {
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  follow();
  await poll();
  expect(m.refresh).toHaveBeenCalledTimes(1);
  expect(m.setState).not.toHaveBeenCalled();
});

it("keeps what it shows when the network fails, and reads again later", async () => {
  m.rpc.mockResolvedValueOnce({
    data: null,
    error: { code: "", message: "Failed to fetch" },
  });
  follow();
  await poll();
  expect(m.refresh).not.toHaveBeenCalled();
  expect(m.setState).not.toHaveBeenCalled();
  answers(advanced());
  await poll();
  expect(m.setState).toHaveBeenCalledTimes(1);
});

it("asks for the page when the server could not read the live at first", async () => {
  answers(snap());
  follow(null);
  await poll();
  expect(m.refresh).toHaveBeenCalledTimes(1);
});

it("coming back to the screen reads once, though two events fire", async () => {
  answers(snap());
  follow();
  listeners.focus();
  listeners.visibilitychange();
  await vi.advanceTimersByTimeAsync(0);
  expect(m.rpc).toHaveBeenCalledTimes(1);
});

it("an older answer that arrives late does not replace a newer one", async () => {
  let late!: (value: unknown) => void;
  m.rpc.mockReturnValueOnce(new Promise((resolve) => (late = resolve)));
  follow();
  await poll();
  answers(advanced());
  await poll();
  late({ data: { snapshot: snap() }, error: null });
  await vi.advanceTimersByTimeAsync(0);
  expect(m.setState).toHaveBeenCalledTimes(1);
  expect(m.setState).toHaveBeenCalledWith(
    expect.objectContaining({ version: 4 }),
  );
});

it("asks for the whole page every five minutes: a personal note changes without touching the live", async () => {
  answers(snap());
  follow();
  await vi.advanceTimersByTimeAsync(4 * 60_000);
  expect(m.refresh).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(70_000);
  expect(m.refresh).toHaveBeenCalledTimes(1);
});
