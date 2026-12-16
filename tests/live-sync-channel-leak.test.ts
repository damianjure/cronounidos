import { beforeEach, expect, it, vi } from "vitest";

// Cambiar de reunión mientras `connect()` espera la sesión no debe dejar un
// canal abierto de la ejecución vieja ni dejar timers de refresco sueltos
// (revisión de código 15/12/2026, hallazgo 4). El efecto se corre a mano, con
// los hooks de React simulados y sus refs persistentes entre «renders».
const m = vi.hoisted(() => ({
  refs: [] as { current: unknown }[],
  cursor: 0,
  effects: [] as (() => void | (() => void))[],
  channels: [] as { name: string; removed: boolean }[],
  handlers: [] as (() => void)[],
  removed: [] as string[],
  sessions: [] as (() => void)[],
  refresh: 0,
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (init: unknown) => [
    typeof init === "function" ? (init as () => unknown)() : init,
    vi.fn(),
  ],
  useRef: (init: unknown) => (
    (m.refs[m.cursor] ??= { current: init }),
    m.refs[m.cursor++]
  ),
  useCallback: (fn: unknown) => fn,
  useEffect: (cb: () => void | (() => void)) => {
    m.effects.push(cb);
  },
}));
vi.mock("@/lib/connectivity", () => ({
  clearStale: vi.fn(),
  useReachability: () => "reachable",
}));
vi.mock("@/lib/client-beacon", () => ({ sendClientEvent: vi.fn() }));
vi.mock("@/lib/live/read-state", () => ({
  readLiveState: vi.fn(async () => {
    m.refresh++;
    return { ok: false, message: "x", unavailable: true };
  }),
}));
vi.mock("@/lib/live/replacements", () => ({
  loadLiveReplacements: vi.fn(async () => []),
  showsLiveReplacements: () => false,
}));
vi.mock("@/lib/supabase/browser", () => {
  const channel = (name: string) => {
    const entry = { name, removed: false };
    m.channels.push(entry);
    const chain: Record<string, unknown> = {};
    chain.on = (_type: string, _filter: unknown, cb?: () => void) => {
      if (typeof cb === "function") m.handlers.push(cb);
      return chain;
    };
    chain.subscribe = () => chain;
    return chain;
  };
  const client = {
    auth: {
      getSession: () =>
        new Promise((resolve) =>
          m.sessions.push(() =>
            resolve({ data: { session: { access_token: "t" } }, error: null }),
          ),
        ),
    },
    realtime: { setAuth: async () => undefined },
    channel,
    removeChannel: (c: { name?: string }) => {
      m.removed.push(String(c.name));
    },
  };
  return { browserClient: () => client };
});

const { useLiveSync } = await import("@/components/live/use-live-sync");

const snapshot = (meetingId: string) =>
  ({
    meetingId,
    version: 1,
    serverNow: "2099-01-01T10:00:00Z",
  }) as never;

beforeEach(() => {
  m.refs = [];
  m.effects = [];
  m.channels = [];
  m.handlers = [];
  m.removed = [];
  m.sessions = [];
  m.refresh = 0;
  vi.stubGlobal("window", {
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  vi.stubGlobal("document", {
    visibilityState: "visible",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  vi.stubGlobal("navigator", { onLine: true });
});

/** One render of the hook; returns the effect it registered. */
function renderOnce(meetingId: string) {
  m.cursor = 0;
  m.effects = [];
  // The hook runs by hand with React mocked, outside a component.
  useLiveSync(snapshot(meetingId), []); // eslint-disable-line react-hooks/rules-of-hooks
  // The sync effect is the one that opens the channels (the last one).
  return m.effects.at(-1)!;
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

it("una ejecución que se limpió mientras conectaba no abre canales", async () => {
  const first = renderOnce("m1")();
  // The meeting changes before the first `getSession()` answers.
  (first as () => void)();
  const second = renderOnce("m2")();
  expect(m.sessions).toHaveLength(2);
  // The old run's session finally answers, after the new run set `mounted`.
  m.sessions[0]();
  await settle();
  expect(m.channels).toHaveLength(0);
  // The new run does connect: both of its channels.
  m.sessions[1]();
  await settle();
  expect(m.channels).toHaveLength(2);
  (second as () => void)();
});

it("al desmontar se cancelan los refrescos con demora que quedaban", async () => {
  const cleanup = renderOnce("m1")() as () => void;
  m.sessions[0]();
  await settle();
  // A Realtime change arrives: a read is scheduled a random moment later.
  expect(m.handlers.length).toBeGreaterThan(0);
  vi.useFakeTimers();
  try {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    m.handlers[0]();
    const before = m.refresh;
    cleanup();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(m.refresh).toBe(before);
  } finally {
    vi.useRealTimers();
    vi.restoreAllMocks();
  }
});
