import { expect, it, vi } from "vitest";
import { ensureOfflineShell } from "../src/lib/pwa-shell";

const nav = () => {
  const postMessage = vi.fn();
  return {
    postMessage,
    nav: {
      serviceWorker: { ready: Promise.resolve({ active: { postMessage } }) },
    } as never,
  };
};
it("asks the worker to rebuild the shell on a normal page", async () => {
  const n = nav();
  await ensureOfflineShell("/inicio", n.nav);
  expect(n.postMessage).toHaveBeenCalledWith("ENSURE_SHELL");
});
it("does nothing on the logout page, which must leave no caches behind", async () => {
  const n = nav();
  await ensureOfflineShell("/salida", n.nav);
  expect(n.postMessage).not.toHaveBeenCalled();
});
it("does nothing without service worker support", async () => {
  await expect(
    ensureOfflineShell("/inicio", {} as never),
  ).resolves.toBeUndefined();
});
