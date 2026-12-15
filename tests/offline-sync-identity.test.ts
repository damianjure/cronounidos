import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { memoryBackend, saveSnapshot } from "@/lib/offline/store";
const m = vi.hoisted(() => ({
  effects: [] as (() => () => void)[],
  backend: null as unknown,
  confirmed: { current: false },
}));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useEffect: (cb: () => () => void) => {
    m.effects.push(cb);
  },
  // LogoutForm is called as a plain function here, outside a render.
  useRef: () => m.confirmed,
}));
vi.mock("@/components/ui/confirm-dialog", () => ({
  useConfirm: () => [null, async () => true],
}));
vi.mock("@/lib/offline/store", async (original) => ({
  ...(await original<typeof import("@/lib/offline/store")>()),
  get idbBackend() {
    return m.backend;
  },
}));
vi.mock("@/lib/diagnostics-queue", () => ({ flushQueuedDiagnostics: vi.fn() }));
vi.mock("@/lib/client-beacon", () => ({ sendClientEvent: vi.fn() }));
vi.mock("@/app/auth/actions", () => ({ signOut: vi.fn() }));
import { OfflineSync } from "@/components/offline-sync";
import { LogoutForm } from "@/components/logout-form";
import {
  offlineEpochKey,
  offlineGrantKey,
  revokeOfflineIdentity,
} from "@/lib/offline/identity";
const userId = "20000000-0000-4000-8000-000000000001";
const other = "20000000-0000-4000-8000-000000000002";
let b: ReturnType<typeof memoryBackend>;
let data: Map<string, string>;
let doc: {
  cookie: string;
  visibilityState: string;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
};
let cleanup: (() => void) | undefined;
beforeEach(() => {
  vi.clearAllMocks();
  m.effects.length = 0;
  m.confirmed.current = false;
  b = memoryBackend();
  m.backend = b;
  data = new Map();
  const localStorage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
    key: (index: number) => [...data.keys()][index] ?? null,
    get length() {
      return data.size;
    },
  };
  doc = {
    cookie: "",
    visibilityState: "visible",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  const target = new EventTarget();
  vi.stubGlobal("window", {
    localStorage,
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    dispatchEvent: target.dispatchEvent.bind(target),
  });
  vi.stubGlobal("document", doc);
  vi.stubGlobal("localStorage", localStorage);
  vi.stubGlobal("navigator", {
    onLine: true,
    locks: {
      request: (_name: string, _options: unknown, cb: () => Promise<unknown>) =>
        Promise.resolve().then(cb),
    },
  });
  vi.stubGlobal("indexedDB", {});
});
afterEach(() => {
  cleanup?.();
  cleanup = undefined;
  vi.unstubAllGlobals();
});
function start() {
  OfflineSync({ userId });
  cleanup = m.effects[0]();
}
function response(id = userId, ageMs = 0) {
  const snapshot = {
    version: 1,
    userId: id,
    syncedAt: new Date(Date.now() - ageMs).toISOString(),
    mine: [],
    meetings: [],
  };
  doc.cookie = `crono-offline-identity-root=${encodeURIComponent(`${id}:${snapshot.syncedAt}`)}`;
  return new Response(JSON.stringify(snapshot), { status: 200 });
}
it("only grants the exact approved response and saves its matching copy", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => response()),
  );
  start();
  await vi.waitFor(() => expect(b.dump().size).toBe(1));
  const snapshot = (await b.get("snapshot")) as { syncedAt: string };
  expect(data.get(offlineGrantKey())).toBe(`${userId}:${snapshot.syncedAt}|`);
});
it("logout submission revokes before its server action and prevents a late response granting again", async () => {
  let finish!: (r: Response) => void;
  const fetcher = vi.fn(
    () =>
      new Promise<Response>((r) => {
        finish = r;
      }),
  );
  vi.stubGlobal("fetch", fetcher);
  start();
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalledOnce());
  const [form] = LogoutForm({ children: "Salir" }).props.children;
  const submit = {
    preventDefault: vi.fn(),
    currentTarget: { requestSubmit: () => form.props.onSubmit(submit) },
  };
  form.props.onSubmit(submit);
  // Nothing is revoked until the person confirms in the dialog.
  expect(submit.preventDefault).toHaveBeenCalledOnce();
  expect(data.get(offlineEpochKey())).toBeFalsy();
  await vi.waitFor(() => expect(data.get(offlineEpochKey())).toBeTruthy());
  // The network can still apply an old Set-Cookie: it must not restore a grant.
  finish(response());
  await new Promise((r) => setTimeout(r, 10));
  expect(data.has(offlineGrantKey())).toBe(false);
  expect(b.dump().size).toBe(0);
});
it("rejects a response for a different current account", async () => {
  const fetcher = vi.fn(async () => response(other));
  vi.stubGlobal("fetch", fetcher);
  start();
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalledOnce());
  await new Promise((r) => setTimeout(r, 10));
  expect(data.has(offlineGrantKey())).toBe(false);
  expect(b.dump().size).toBe(0);
});
it("another tab's revocation aborts synchronization and removes its listeners on cleanup", async () => {
  let finish!: (r: Response) => void;
  const fetcher = vi.fn(
    () =>
      new Promise<Response>((r) => {
        finish = r;
      }),
  );
  vi.stubGlobal("fetch", fetcher);
  start();
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalledOnce());
  data.set(offlineEpochKey(), "other-tab-revocation");
  const event = new Event("storage");
  Object.defineProperty(event, "key", { value: offlineEpochKey() });
  window.dispatchEvent(event);
  finish(response());
  await new Promise((r) => setTimeout(r, 10));
  expect(data.has(offlineGrantKey())).toBe(false);
  expect(b.dump().size).toBe(0);
  cleanup?.();
  cleanup = undefined;
  expect(doc.removeEventListener).toHaveBeenCalledWith(
    "visibilitychange",
    expect.any(Function),
  );
});
it("revocation removes every local editor backup, whoever owns it, and nothing else", () => {
  data.set(`crono:editor-backup:${userId}:meeting-1`, "{}");
  data.set(`crono:editor-backup:${other}:meeting-2`, "{}");
  data.set("crono:editor-backup:meeting-1", "{}"); // key from before isolation
  data.set("crono:directory-search", "stays");
  revokeOfflineIdentity();
  expect(
    [...data.keys()].filter((k) => k.startsWith("crono:editor-backup:")),
  ).toEqual([]);
  expect(data.get("crono:directory-search")).toBe("stays");
});
it("revocation still removes the editor backups if writing the epoch fails", () => {
  data.set(`crono:editor-backup:${userId}:meeting-1`, "{}");
  const failing = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: () => {
      throw new Error("quota");
    },
    removeItem: (key: string) => void data.delete(key),
    key: (index: number) => [...data.keys()][index] ?? null,
    get length() {
      return data.size;
    },
  };
  vi.stubGlobal("localStorage", failing);
  expect(() => revokeOfflineIdentity()).toThrow("quota");
  expect(data.size).toBe(0);
});
it("revocation still removes the grant if writing the epoch fails", () => {
  data.set(offlineGrantKey(), "old");
  vi.stubGlobal("localStorage", {
    setItem: () => {
      throw new Error("quota");
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  });
  expect(() => revokeOfflineIdentity()).toThrow("quota");
  expect(data.has(offlineGrantKey())).toBe(false);
});

it("a server-side auth transition blocks an in-flight response even without a storage event", async () => {
  let finish!: (r: Response) => void;
  const fetcher = vi.fn(
    () =>
      new Promise<Response>((r) => {
        finish = r;
      }),
  );
  vi.stubGlobal("fetch", fetcher);
  start();
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalledOnce());
  const result = response();
  doc.cookie += "; crono-offline-identity-root-auth-epoch=new-session";
  finish(result);
  await new Promise((r) => setTimeout(r, 10));
  expect(data.has(offlineGrantKey())).toBe(false);
  expect(b.dump().size).toBe(0);
});

it("lost approval revokes the server epoch and clears even a fresh local copy", async () => {
  await saveSnapshot(b, {
    version: 1,
    userId,
    syncedAt: new Date().toISOString(),
    mine: [],
    meetings: [],
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      doc.cookie = "crono-offline-identity-root-auth-epoch=approval-revoked";
      return new Response(null, { status: 401 });
    }),
  );
  start();
  await vi.waitFor(() => expect(b.dump().size).toBe(0));
  expect(data.has(offlineGrantKey())).toBe(false);
});

it("serializes two same-user synchronizers so the latest cookie still matches the saved copy", async () => {
  let queue = Promise.resolve<unknown>(undefined);
  const request = vi.fn(
    (_name: string, _options: unknown, cb: () => Promise<unknown>) => {
      const next = queue.then(cb);
      queue = next.catch(() => undefined);
      return next;
    },
  );
  vi.stubGlobal("navigator", { onLine: true, locks: { request } });
  let finish!: (r: Response) => void;
  const fetcher = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<Response>((r) => {
          finish = r;
        }),
    )
    .mockImplementationOnce(async () => response());
  vi.stubGlobal("fetch", fetcher);
  OfflineSync({ userId });
  const first = m.effects[0]();
  OfflineSync({ userId });
  const second = m.effects[1]();
  try {
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
    expect(fetcher).toHaveBeenCalledTimes(1);
    // Already 15 minutes old, so the waiting synchronizer asks too.
    finish(response(userId, 15 * 60 * 1000));
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    await queue;
    const snapshot = (await b.get("snapshot")) as {
      userId: string;
      syncedAt: string;
    };
    expect(data.get(offlineGrantKey())).toBe(
      `${snapshot.userId}:${snapshot.syncedAt}|`,
    );
    expect(decodeURIComponent(doc.cookie.split("=")[1])).toBe(
      `${snapshot.userId}:${snapshot.syncedAt}`,
    );
  } finally {
    first();
    second();
  }
});

it("does not enable an uncoordinated copy if cross-tab locks are unavailable", () => {
  data.set(offlineGrantKey(), "old-copy");
  vi.stubGlobal("navigator", { onLine: true });
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  OfflineSync({ userId });
  m.effects[0]();
  expect(data.has(offlineGrantKey())).toBe(false);
  expect(fetcher).not.toHaveBeenCalled();
});

const settle = () => new Promise((r) => setTimeout(r, 10));
async function grantedCopy(ageMs = 0) {
  const syncedAt = new Date(Date.now() - ageMs).toISOString();
  await saveSnapshot(b, {
    version: 1,
    userId,
    syncedAt,
    mine: [],
    meetings: [],
  });
  doc.cookie = `crono-offline-identity-root=${encodeURIComponent(`${userId}:${syncedAt}`)}`;
  data.set(offlineGrantKey(), `${userId}:${syncedAt}|`);
}
function returnToApp() {
  doc.addEventListener.mock.calls.find(
    ([name]) => name === "visibilitychange",
  )![1]();
}

it("does not ask again on mount or on return while the granted copy is under 15 minutes old", async () => {
  await grantedCopy();
  const fetcher = vi.fn(async () => response());
  vi.stubGlobal("fetch", fetcher);
  start();
  await settle();
  returnToApp();
  await settle();
  expect(fetcher).not.toHaveBeenCalled();
});

it("asks again once the granted copy is 15 minutes old", async () => {
  await grantedCopy(15 * 60 * 1000);
  const fetcher = vi.fn(async () => response());
  vi.stubGlobal("fetch", fetcher);
  start();
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalledOnce());
});

it("always asks again when the connection comes back", async () => {
  await grantedCopy();
  const fetcher = vi.fn(async () => response());
  vi.stubGlobal("fetch", fetcher);
  start();
  await settle();
  window.dispatchEvent(new Event("online"));
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalledOnce());
});

it.each([
  ["the grant was removed", () => void data.delete(offlineGrantKey())],
  ["the identity cookie is gone", () => void (doc.cookie = "")],
  [
    "the session changed",
    () =>
      void (doc.cookie += "; crono-offline-identity-root-auth-epoch=new-one"),
  ],
])("asks again for a recent copy when %s", async (_case, change) => {
  await grantedCopy();
  change();
  const fetcher = vi.fn(async () => response());
  vi.stubGlobal("fetch", fetcher);
  start();
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalledOnce());
});
