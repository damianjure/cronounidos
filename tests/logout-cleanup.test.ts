import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  deleted: vi.fn(),
  state: vi.fn(),
  effects: [] as (() => void)[],
}));
vi.mock("@/lib/offline/store", () => ({ deleteOfflineDatabase: m.deleted }));
vi.mock("@/components/directory/use-directory-search", () => ({
  clearDirectorySearch: vi.fn(),
}));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: () => ["cleaning", m.state],
  useEffect: (cb: () => void) => {
    m.effects.push(cb);
  },
}));
import Logout from "@/components/logout-cleanup";
beforeEach(() => {
  vi.clearAllMocks();
  m.effects.length = 0;
  const cache = { keys: async () => [], delete: async () => true };
  vi.stubGlobal("window", { caches: cache });
  vi.stubGlobal("caches", cache);
  vi.stubGlobal("navigator", {
    serviceWorker: { controller: { postMessage: vi.fn() } },
  });
});
afterEach(() => vi.unstubAllGlobals());
it.each([true, false])(
  "does not claim deletion succeeded when IndexedDB returns %s",
  async (deleted) => {
    m.deleted.mockResolvedValue(deleted);
    Logout();
    m.effects.forEach((cb) => cb());
    await vi.waitFor(() =>
      expect(m.state).toHaveBeenCalledWith(deleted ? "ready" : "failed"),
    );
  },
);
it("reports a thrown cleanup failure instead of successful cleanup", async () => {
  m.deleted.mockRejectedValue(new Error("storage unavailable"));
  Logout();
  m.effects.forEach((cb) => cb());
  await vi.waitFor(() => expect(m.state).toHaveBeenCalledWith("failed"));
  expect(m.state).not.toHaveBeenCalledWith("ready");
});
