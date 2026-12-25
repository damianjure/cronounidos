import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  STALE_MESSAGE,
  clearStale,
  beatSignal,
  errorCopy,
  getReachability,
  nextReachability,
  recheckConnection,
} from "@/lib/connectivity";

const read = (path: string) => readFileSync(path, "utf8");

describe("nextReachability", () => {
  const table = [
    // prev, ok, onLine, next
    ["reachable", true, true, "reachable"],
    ["reachable", false, true, "unreachable"],
    ["unreachable", true, true, "reachable"],
    ["unreachable", false, true, "unreachable"],
    ["reachable", true, false, "unreachable"],
    ["reachable", false, false, "unreachable"],
    ["unreachable", true, false, "unreachable"],
    ["unreachable", false, false, "unreachable"],
  ] as const;
  it.each(table)("%s + ok=%s onLine=%s -> %s", (prev, ok, onLine, next) => {
    expect(nextReachability(prev, { ok, onLine })).toBe(next);
  });
});

describe("errorCopy", () => {
  it("says there is no connection when the phone is offline or the server is unreachable", () => {
    const network =
      "Sin conexión con el servidor. Probá de nuevo en un momento.";
    expect(errorCopy({ reachable: true, onLine: false })).toBe(network);
    expect(errorCopy({ reachable: false, onLine: true })).toBe(network);
    expect(errorCopy({ reachable: false, onLine: false })).toBe(network);
  });
  it("keeps the generic copy for every other error", () => {
    expect(errorCopy({ reachable: true, onLine: true })).toBe(
      "Fue un problema nuestro. Probá de nuevo en unos segundos.",
    );
  });
});

describe("clearStale", () => {
  it("drops the stale-response message once a read works or a sync ends", () => {
    expect(clearStale(STALE_MESSAGE, true)).toBe("");
  });
  it("keeps it while the sync has not worked", () => {
    expect(clearStale(STALE_MESSAGE, false)).toBe(STALE_MESSAGE);
  });
  it("never touches any other message", () => {
    expect(clearStale("Otra cosa", true)).toBe("Otra cosa");
    expect(clearStale("", true)).toBe("");
  });
});

describe("heartbeat endpoint", () => {
  it("answers 204 with no body, no cookies and no caching", async () => {
    const { GET } = await import("@/app/api/latido/route");
    const response = GET();
    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
  it("skips the session proxy so a Supabase outage is not read as our server being down", () => {
    expect(read("src/proxy.ts")).toMatch(/matcher:[\s\S]*api\/latido/);
  });
  it("does not read the session or any data", () => {
    const source = read("src/app/api/latido/route.ts");
    expect(source).not.toMatch(/cookies|supabase|accessContext|auth/i);
  });
});

describe("banner and error state consume the shared state", () => {
  it("both use the shared hook", () => {
    for (const file of [
      "src/components/offline-banner.tsx",
      "src/components/error-state.tsx",
    ])
      expect(read(file), file).toContain("useReachability");
  });
  it("the banner tells a dead server apart from a dead phone", () => {
    const source = read("src/components/offline-banner.tsx");
    expect(source).toContain("Sin conexión con el servidor.");
    expect(source).toContain('className="offline-banner"');
  });
  it("the error state never inspects error.message (Next hides it in production)", () => {
    const source = read("src/components/error-state.tsx");
    expect(source).toContain("errorCopy");
    expect(source).not.toMatch(/\.message/);
  });
});

describe("live console", () => {
  // The console and its hooks (sync and commands) together.
  const source =
    read("src/components/live/live-console.tsx") +
    read("src/components/live/use-live-sync.ts") +
    read("src/components/live/use-live-commands.ts");
  it("shares the reachability state with the banner", () => {
    expect(source).toContain("useReachability");
    expect(source).toMatch(/const online = readOnline && reachable/);
  });
  it("re-reads as soon as the server is reachable again", () => {
    expect(source).toMatch(
      /if \(reachable && !wasReachable\.current\) void refresh\(\)/,
    );
  });
  it("clears the stale-response message through clearStale on a good read", () => {
    expect(source).toContain("clearStale");
    expect(source).toContain("STALE_MESSAGE");
    expect(source).toMatch(
      /setMessage\(\(current\) => clearStale\(current, true\)\)/,
    );
    expect(source).not.toContain('"Respuesta no recibida.');
  });
});

describe("beatSignal", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  it("aborts after the timeout when AbortSignal.timeout does not exist", () => {
    vi.useFakeTimers();
    vi.stubGlobal("AbortSignal", class extends EventTarget {});
    const { signal, clear } = beatSignal(4000);
    expect(signal.aborted).toBe(false);
    vi.advanceTimersByTime(3999);
    expect(signal.aborted).toBe(false);
    vi.advanceTimersByTime(1);
    expect(signal.aborted).toBe(true);
    clear();
  });
  it("stops the fallback timer once the beat answered", () => {
    vi.useFakeTimers();
    vi.stubGlobal("AbortSignal", class extends EventTarget {});
    const { signal, clear } = beatSignal(4000);
    clear();
    vi.advanceTimersByTime(10_000);
    expect(signal.aborted).toBe(false);
  });
  it("uses the native timeout signal when it exists", () => {
    const native = new AbortController().signal;
    const timeout = vi.fn(() => native);
    vi.stubGlobal("AbortSignal", { timeout });
    expect(beatSignal(4000).signal).toBe(native);
    expect(timeout).toHaveBeenCalledWith(4000);
  });
});

describe("heartbeat ordering", () => {
  afterEach(() => vi.unstubAllGlobals());
  const answer = (status: number) => ({ status }) as Response;
  const deferred = () => {
    let settle!: (value: Response) => void;
    let fail!: (reason: unknown) => void;
    const promise = new Promise<Response>((resolve, reject) => {
      settle = resolve;
      fail = reject;
    });
    return { promise, settle, fail };
  };

  it("an old beat that fails late does not undo a newer beat that worked", async () => {
    vi.stubGlobal("navigator", { onLine: true });
    const slow = deferred();
    const fast = deferred();
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(slow.promise)
      .mockReturnValueOnce(fast.promise);
    vi.stubGlobal("fetch", fetchMock);
    const first = recheckConnection();
    const second = recheckConnection();
    fast.settle(answer(204));
    await second;
    slow.fail(new Error("timeout"));
    await first;
    expect(getReachability()).toBe("reachable");
  });

  it("positive control: the latest beat failing does flag the server", async () => {
    vi.stubGlobal("navigator", { onLine: true });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(answer(503)));
    await recheckConnection();
    expect(getReachability()).toBe("unreachable");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(answer(204)));
    await recheckConnection();
    expect(getReachability()).toBe("reachable");
  });
});
