import { afterEach, expect, it, vi } from "vitest";
import { sweepOfflineCopy } from "@/lib/offline/sweep";

afterEach(() => vi.unstubAllGlobals());
it("borra la base offline cuando se llega sin sesión (SW-1)", async () => {
  const deleteDatabase = vi.fn(() => {
    const request: { onsuccess?: () => void } = {};
    queueMicrotask(() => request.onsuccess?.());
    return request;
  });
  vi.stubGlobal("indexedDB", { deleteDatabase });
  vi.stubGlobal("document", { cookie: "" });
  vi.stubGlobal("window", { dispatchEvent: () => true });
  vi.stubGlobal("localStorage", {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  });
  await expect(sweepOfflineCopy()).resolves.toBe(true);
  expect(deleteDatabase).toHaveBeenCalledWith("crono-offline");
});
it("informa false si la base está bloqueada", async () => {
  vi.stubGlobal("indexedDB", {
    deleteDatabase: () => {
      const request: { onblocked?: () => void } = {};
      queueMicrotask(() => request.onblocked?.());
      return request;
    },
  });
  vi.stubGlobal("document", { cookie: "" });
  vi.stubGlobal("window", { dispatchEvent: () => true });
  vi.stubGlobal("localStorage", {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  });
  await expect(sweepOfflineCopy()).resolves.toBe(false);
});
