import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { it, expect, vi } from "vitest";
type WorkerEvent = {
  request?: { method: string; url: string; mode: string };
  data?: string;
  waitUntil?: (p: Promise<unknown>) => void;
  respondWith?: (p: Promise<unknown>) => void;
};
function worker(prefix = "") {
  const handlers = new Map<string, (e: WorkerEvent) => void>();
  const cache = {
    addAll: vi.fn(async () => {}),
    match: vi.fn(async () => new Response("Offline público")),
  };
  const caches = {
    open: vi.fn(async () => cache),
    keys: vi.fn(async () => [
      "chrono-public-shell-v1",
      "chrono-public-shell-v2",
      "otra-app-cache",
      "chrono-public-shell:root:v3",
      "chrono-public-shell:crono:v2",
      "chrono-public-shell:crono:v3",
    ]),
    delete: vi.fn(async (key: string) => key.length > 0),
    match: vi.fn(async () => new Response("Offline público")),
  };
  const fetch = vi.fn(async () => new Response("Respuesta de red"));
  const self = {
    location: {
      origin: "https://chrono.example.invalid",
      href: `https://chrono.example.invalid${prefix}/sw.js`,
    },
    addEventListener: (n: string, fn: (e: WorkerEvent) => void) =>
      handlers.set(n, fn),
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn(async () => {}) },
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), {
    self,
    caches,
    fetch,
    URL,
    Response,
  });
  return { handlers, cache, caches, fetch, self };
}
it("instalación guarda SOLO fallback e íconos públicos", async () => {
  const w = worker();
  let pending: Promise<unknown> | undefined;
  w.handlers.get("install")!({
    waitUntil: (p) => {
      pending = p;
    },
  });
  await pending;
  expect(w.cache.addAll).toHaveBeenCalledWith([
    "/offline.html",
    "/icons/icon-192.png",
    "/icons/icon-512.png",
  ]);
});
it("activación elimina versiones viejas y toma control", async () => {
  const w = worker();
  let pending: Promise<unknown> | undefined;
  w.handlers.get("activate")!({
    waitUntil: (p) => {
      pending = p;
    },
  });
  await pending;
  expect(w.caches.delete).not.toHaveBeenCalledWith("otra-app-cache");
  expect(w.caches.delete).toHaveBeenCalledWith("chrono-public-shell-v1");
  expect(w.caches.delete).toHaveBeenCalledWith("chrono-public-shell-v2");
  expect(w.caches.delete).not.toHaveBeenCalledWith(
    "chrono-public-shell:root:v3",
  );
  expect(w.self.clients.claim).toHaveBeenCalledOnce();
});
it("fetch API y POST no se cachean ni interceptan", () => {
  const w = worker();
  const respond = vi.fn();
  for (const [method, url] of [
    ["GET", "https://chrono.example.invalid/api/private"],
    ["POST", "https://chrono.example.invalid/inicio"],
  ])
    w.handlers.get("fetch")!({
      request: { method, url, mode: "cors" },
      respondWith: respond,
    });
  expect(respond).not.toHaveBeenCalled();
  expect(w.caches.open).not.toHaveBeenCalled();
});
it("navegación usa red; si falla usa fallback público, nunca documento autenticado", async () => {
  const w = worker();
  w.fetch.mockRejectedValue(new Error("offline"));
  let pending: Promise<unknown> | undefined;
  w.handlers.get("fetch")!({
    request: {
      method: "GET",
      url: "https://chrono.example.invalid/inicio",
      mode: "navigate",
    },
    respondWith: (p) => {
      pending = p;
    },
  });
  const response = (await pending) as Response;
  expect(await response.text()).toBe("Offline público");
  expect(w.cache.match).toHaveBeenCalledWith("/offline.html");
});
it("logout elimina solo las cachés propias, sin afectar otras aplicaciones", async () => {
  const w = worker();
  let pending: Promise<unknown> | undefined;
  w.handlers.get("message")!({
    data: "LOGOUT",
    waitUntil: (p) => {
      pending = p;
    },
  });
  await pending;
  expect(w.caches.delete.mock.calls.map((c) => c[0]).sort()).toEqual([
    "chrono-public-shell-v1",
    "chrono-public-shell-v2",
    "chrono-public-shell:root:v3",
  ]);
});
it("/crono instala fallback dentro del prefijo y conserva cachés ajenas", async () => {
  const w = worker("/crono");
  let pending: Promise<unknown> | undefined;
  const waitUntil = (p: Promise<unknown>) => {
    pending = p;
  };
  w.handlers.get("install")!({ waitUntil });
  await pending;
  expect(w.cache.addAll).toHaveBeenCalledWith([
    "/crono/offline.html",
    "/crono/icons/icon-192.png",
    "/crono/icons/icon-512.png",
  ]);
  w.handlers.get("activate")!({ waitUntil });
  await pending;
  expect(w.caches.delete.mock.calls.map((c) => c[0])).toEqual([
    "chrono-public-shell:crono:v2",
  ]);
  w.handlers.get("message")!({ data: "LOGOUT", waitUntil });
  await pending;
  expect(w.caches.delete.mock.calls.map((c) => c[0])).toContain(
    "chrono-public-shell:crono:v3",
  );
  expect(w.caches.delete).not.toHaveBeenCalledWith(
    "chrono-public-shell:root:v3",
  );
  expect(w.caches.delete).not.toHaveBeenCalledWith("otra-app-cache");
});
it("/crono no intercepta navegación de otras apps ni orígenes", () => {
  const w = worker("/crono");
  const respondWith = vi.fn();
  for (const url of [
    "https://chrono.example.invalid/otra",
    "https://chrono.example.invalid/cronometro",
    "https://external.invalid/crono/inicio",
  ])
    w.handlers.get("fetch")!({
      request: { method: "GET", mode: "navigate", url },
      respondWith,
    });
  expect(respondWith).not.toHaveBeenCalled();
});
it("/crono usa su fallback público sin cachear navegación privada", async () => {
  const w = worker("/crono");
  w.fetch.mockRejectedValue(new Error("offline"));
  let pending: Promise<unknown> | undefined;
  w.handlers.get("fetch")!({
    request: {
      method: "GET",
      mode: "navigate",
      url: "https://chrono.example.invalid/crono/inicio",
    },
    respondWith: (p) => {
      pending = p;
    },
  });
  expect(await ((await pending) as Response).text()).toBe("Offline público");
  expect(w.cache.match).toHaveBeenCalledWith("/crono/offline.html");
  expect(w.cache.addAll).not.toHaveBeenCalled();
});
