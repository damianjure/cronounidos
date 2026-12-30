// The whole LiveConsole run by hand against a fake world: reads, commands,
// Realtime channels and browser events. Importing this file installs the mocks,
// so import it before the console.
import type { ReactElement } from "react";
import { vi } from "vitest";
import { findAll, mount, open, stub, textOf, type Node } from "./hook-host";

const state = vi.hoisted(() => {
  type Handler = (payload?: unknown) => void;
  type Channel = {
    name: string;
    removed: boolean;
    handlers: Record<string, Handler>;
    status?: (value: string) => void;
  };
  return {
    channels: [] as Channel[],
    listeners: new Map<string, Set<() => void>>(),
    reachability: "reachable" as string,
    snapshot: {} as Record<string, unknown>,
    parts: {} as Record<string, unknown>,
    read: vi.fn(),
    replacements: vi.fn(),
    recheck: vi.fn(),
    rpc: vi.fn(),
    beacon: vi.fn(),
    actions: {
      applyLiveChanges: vi.fn(),
      closeInterruptedLive: vi.fn(),
      dismissControlLoss: vi.fn(),
      dismissHandoverOutcome: vi.fn(),
      controlLive: vi.fn(),
      handOverLive: vi.fn(),
      answerLiveHandover: vi.fn(),
      interruptLive: vi.fn(),
      operateLive: vi.fn(),
      readLiveCandidates: vi.fn(),
      readSubstituteCandidates: vi.fn(),
      resumeLive: vi.fn(),
      setLiveSubstitute: vi.fn(),
    },
  };
});
// vi.hoisted values cannot be exported directly.
export const world = state;

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("./hook-host")).hostHooks,
}));
vi.mock("@/lib/live-actions", () => world.actions);
vi.mock("@/lib/client-beacon", () => ({ sendClientEvent: world.beacon }));
vi.mock("@/lib/connectivity", async (original) => ({
  ...(await original<typeof import("@/lib/connectivity")>()),
  useReachability: () => world.reachability,
  recheckConnection: world.recheck,
}));
vi.mock("@/lib/live/read-state", () => ({ readLiveState: world.read }));
vi.mock("@/lib/live/replacements", async (original) => ({
  ...(await original<typeof import("@/lib/live/replacements")>()),
  loadLiveReplacements: world.replacements,
}));
vi.mock("@/lib/supabase/browser", () => {
  const client = {
    rpc: world.rpc,
    auth: {
      getSession: async () => ({
        data: { session: { access_token: "token" } },
        error: null,
      }),
    },
    realtime: { setAuth: async () => undefined },
    channel(name: string) {
      const channel = {
        name,
        removed: false,
        handlers: {} as Record<string, (payload?: unknown) => void>,
        status: undefined as ((value: string) => void) | undefined,
      };
      world.channels.push(channel);
      const chain = {
        channel,
        on(
          type: string,
          filter: { event?: string },
          handler: (payload?: unknown) => void,
        ) {
          channel.handlers[type === "broadcast" ? String(filter.event) : type] =
            handler;
          return chain;
        },
        subscribe(status: (value: string) => void) {
          channel.status = status;
          return chain;
        },
      };
      return chain;
    },
    removeChannel(chain: { channel: { removed: boolean } }) {
      chain.channel.removed = true;
    },
  };
  return { browserClient: () => client };
});
vi.mock("@/components/ui/button", async () => ({
  Button: (await import("./hook-host")).stub("Button"),
}));
vi.mock("next/link", async () => ({
  default: (await import("./hook-host")).stub("Link"),
}));
vi.mock("@/components/access-denied", async () => ({
  AccessDenied: (await import("./hook-host")).stub("AccessDenied"),
}));
vi.mock("@/components/use-keep-focus", () => ({ useKeepFocus: () => {} }));
vi.mock("@/components/use-mobile-layout", () => ({
  useMobileLayout: () => false,
}));
vi.mock("@/components/ui/use-back-dismiss", () => ({
  useBackDismiss: () => ({ retire: async () => {}, keep: () => {} }),
}));
vi.mock("@/components/live/use-wake-lock", () => ({
  useWakeLock: (enabled: boolean) => enabled,
}));
vi.mock("@/components/live/use-block-songs", () => ({
  useBlockSongs: () => ({}),
}));
vi.mock("@/components/live/use-worship-songs", () => ({
  useWorshipSongs: () => null,
}));
vi.mock("@/components/live/live-announcer", () => ({
  LiveAnnouncer: stub("LiveAnnouncer"),
}));
vi.mock("@/components/live/live-actions-menu", () => ({
  LiveActionsMenu: stub("LiveActionsMenu"),
}));
vi.mock("@/components/live/live-dialog", () => ({
  LiveDialog: stub("LiveDialog"),
}));
vi.mock("@/components/live/take-control", () => ({
  TakeControl: stub("TakeControl"),
}));
vi.mock("@/components/live/interruption-panel", () => ({
  InterruptionPanel: stub("InterruptionPanel"),
}));
vi.mock("@/components/live/live-message-composer", () => ({
  LiveMessageComposer: stub("LiveMessageComposer"),
}));
vi.mock("@/components/live/live-replacements", () => ({
  LiveReplacements: stub("LiveReplacements"),
}));
vi.mock("@/components/live/live-own-posts", () => ({
  LiveOwnPosts: stub("LiveOwnPosts"),
}));
vi.mock("@/components/live/lyrics-updated-signal", () => ({
  LyricsUpdatedSignal: stub("LyricsUpdatedSignal"),
}));
vi.mock("@/components/live/live-close-confirm", () => ({
  LiveCloseConfirm: stub("LiveCloseConfirm"),
}));
vi.mock("@/components/live/live-start-confirm", () => ({
  LiveStartConfirm: stub("LiveStartConfirm"),
}));
vi.mock("@/components/live/handover-picker", () => ({
  HandoverPicker: stub("HandoverPicker"),
}));

export const uid = (n: number) =>
  `52000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const MEETING = uid(1);
export const START = "2099-11-01T13:05:00Z";

const block = (
  n: number,
  name: string,
  status: "pending" | "running",
  plannedStart: string,
) => ({
  id: uid(n),
  name,
  durationSeconds: 600,
  plannedStart,
  actualStart: status === "pending" ? null : plannedStart,
  actualEnd: null,
  status,
});

export function rawSnapshot(over: Record<string, unknown> = {}) {
  return {
    stageMessage: null,
    meetingId: MEETING,
    title: "Encuentro DEMO",
    revisionId: uid(2),
    timezone: "America/Argentina/Buenos_Aires",
    version: 3,
    status: "running",
    canOperate: true,
    canLead: true,
    startedAt: "2099-11-01T13:00:00Z",
    closedAt: null,
    activeBlockId: uid(10),
    serverNow: START,
    blocks: [
      block(10, "Apertura", "running", "2099-11-01T13:00:00Z"),
      block(11, "Prédica", "pending", "2099-11-01T13:10:00Z"),
      block(12, "Ofrenda", "pending", "2099-11-01T13:20:00Z"),
    ],
    ...over,
  };
}

/** The activity list once «Apertura» is finished and «Prédica» runs. */
export const advanced = () => ({
  version: 4,
  activeBlockId: uid(11),
  blocks: [
    block(11, "Prédica", "running", "2099-11-01T13:10:00Z"),
    block(12, "Ofrenda", "pending", "2099-11-01T13:20:00Z"),
  ],
});

export const noParts = () => ({
  interruption: null,
  pendingChanges: null,
  resumeOptions: null,
  relay: null,
  control: null,
  canTake: null,
});

export const answer = (over: Record<string, unknown> = {}) => ({
  data: { ...world.snapshot, ...over },
  error: null,
  parts: { ...world.parts },
});

export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

export const browser = {
  online(value: boolean) {
    (navigator as { onLine: boolean }).onLine = value;
  },
  visibility(value: "visible" | "hidden") {
    (document as unknown as { visibilityState: string }).visibilityState =
      value;
  },
  emit(event: string) {
    for (const listener of world.listeners.get(event) ?? []) listener();
  },
  listenerCount: () =>
    [...world.listeners.values()].reduce((n, set) => n + set.size, 0),
};

export function install() {
  vi.useFakeTimers({
    toFake: [
      "setTimeout",
      "clearTimeout",
      "setInterval",
      "clearInterval",
      "Date",
      "performance",
    ],
  });
  vi.setSystemTime(new Date(START));
  world.channels = [];
  world.listeners = new Map();
  world.reachability = "reachable";
  world.snapshot = rawSnapshot();
  world.parts = noParts();
  world.read.mockReset().mockImplementation(async () => answer());
  world.replacements.mockReset().mockResolvedValue([]);
  world.recheck.mockReset().mockResolvedValue(undefined);
  world.rpc.mockReset().mockResolvedValue({ data: null, error: null });
  world.beacon.mockReset();
  for (const action of Object.values(world.actions))
    action.mockReset().mockResolvedValue({ ok: true });
  const listen = {
    addEventListener(event: string, listener: () => void) {
      if (!world.listeners.has(event)) world.listeners.set(event, new Set());
      world.listeners.get(event)!.add(listener);
    },
    removeEventListener(event: string, listener: () => void) {
      world.listeners.get(event)?.delete(listener);
    },
  };
  vi.stubGlobal("window", { ...listen });
  vi.stubGlobal("document", {
    ...listen,
    visibilityState: "visible",
    fullscreenElement: null,
    documentElement: {},
    querySelector: () => null,
  });
  vi.stubGlobal("navigator", { onLine: true });
}

export function uninstall() {
  vi.useRealTimers();
  vi.unstubAllGlobals();
}

export async function console_(over: Record<string, unknown> = {}) {
  const { LiveConsole } = await import("@/components/live/live-console");
  const { liveSnapshot } = await import("@/lib/live/model");
  world.snapshot = rawSnapshot(over);
  const initial = liveSnapshot.parse(world.snapshot);
  const host = mount(() =>
    (LiveConsole as (props: object) => ReactElement)({
      initial,
    }),
  );
  const tree = () => open(host.output);
  const all = (match: (node: Node) => boolean) => findAll(tree(), match);
  const screen = {
    ...host,
    tree,
    all,
    text: () => textOf(tree()),
    labelled: (label: string) => all((n) => n.props["aria-label"] === label)[0],
    stubs: (name: string) => all((n) => n.type === name),
    button(name: string) {
      const found = all(
        (n) =>
          (n.type === "Button" || n.type === "button") &&
          (n.props["aria-label"] === name || textOf(n) === name),
      )[0];
      if (!found) throw new Error(`No button «${name}»`);
      return found;
    },
    async press(name: string) {
      const button = screen.button(name);
      (button.props.onClick as () => void)();
      await host.settle();
    },
    async call(node: Node, prop: string, ...args: unknown[]) {
      (node.props[prop] as (...a: unknown[]) => void)(...args);
      await host.settle();
    },
    /** Heading of «Actividad en curso». */
    nowHeading: () =>
      textOf(
        findAll(
          [screen.labelled("Actividad en curso")],
          (n) => n.type === "h2",
        )[0],
      ),
    alert: () =>
      textOf(all((n) => n.props.className === "notice error")) || null,
  };
  // The first read (scheduled by the sync effect) and the Realtime join.
  await screen.advance(1);
  return screen;
}
