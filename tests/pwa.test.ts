import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { it, expect, vi } from "vitest";
type WorkerEvent = {
  request?: { method: string; url: string; mode: string };
  data?: string;
  waitUntil?: (p: Promise<unknown>) => void;
  respondWith?: (p: Promise<unknown>) => void;
};
function worker(prefix = "", cached = true) {
  const handlers = new Map<string, (e: WorkerEvent) => void>();
  const cache = {
    addAll: vi.fn(async () => {}),
    match: vi.fn(async () =>
      cached ? new Response("Offline público") : undefined,
    ),
  };
  const caches = {
    open: vi.fn(async () => cache),
    keys: vi.fn(async () => [
      "chrono-public-shell-v1",
      "chrono-public-shell-v2",
      "otra-app-cache",
      "chrono-public-shell:root:v3",
      "chrono-public-shell:root:v4",
      "chrono-public-shell:root:v5",
      "chrono-public-shell:root:v6",
      "chrono-public-shell:root:v7",
      "chrono-public-shell:root:v8",
      "chrono-public-shell:root:v9",
      "chrono-public-shell:root:v11",
      "chrono-public-shell:crono:v2",
      "chrono-public-shell:crono:v3",
      "chrono-public-shell:crono:v4",
      "chrono-public-shell:crono:v5",
      "chrono-public-shell:crono:v6",
      "chrono-public-shell:crono:v7",
      "chrono-public-shell:crono:v8",
      "chrono-public-shell:crono:v9",
      "chrono-public-shell:crono:v11",
    ]),
    delete: vi.fn(async (key: string) => key.length > 0),
    match: vi.fn(async () => new Response("Offline público")),
  };
  const fetch = vi.fn(async () => new Response("Respuesta de red"));
  const deleteDatabase = vi.fn(() => {
    const request: { onsuccess?: () => void } = {};
    queueMicrotask(() => request.onsuccess?.());
    return request;
  });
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
    indexedDB: { deleteDatabase },
  });
  return { handlers, cache, caches, fetch, self, deleteDatabase };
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
    "/offline.css",
    "/offline-reader.js",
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
  expect(w.caches.delete).toHaveBeenCalledWith("chrono-public-shell:root:v3");
  expect(w.caches.delete).toHaveBeenCalledWith("chrono-public-shell:root:v4");
  expect(w.caches.delete).not.toHaveBeenCalledWith(
    "chrono-public-shell:root:v11",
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
  expect(w.caches.match).toHaveBeenCalledWith("/offline.html", {
    cacheName: "chrono-public-shell:root:v11",
  });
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
    "chrono-public-shell:root:v11",
    "chrono-public-shell:root:v3",
    "chrono-public-shell:root:v4",
    "chrono-public-shell:root:v5",
    "chrono-public-shell:root:v6",
    "chrono-public-shell:root:v7",
    "chrono-public-shell:root:v8",
    "chrono-public-shell:root:v9",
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
    "/crono/offline.css",
    "/crono/offline-reader.js",
    "/crono/icons/icon-192.png",
    "/crono/icons/icon-512.png",
  ]);
  w.handlers.get("activate")!({ waitUntil });
  await pending;
  expect(w.caches.delete.mock.calls.map((c) => c[0])).toEqual([
    "chrono-public-shell:crono:v2",
    "chrono-public-shell:crono:v3",
    "chrono-public-shell:crono:v4",
    "chrono-public-shell:crono:v5",
    "chrono-public-shell:crono:v6",
    "chrono-public-shell:crono:v7",
    "chrono-public-shell:crono:v8",
    "chrono-public-shell:crono:v9",
  ]);
  w.handlers.get("message")!({ data: "LOGOUT", waitUntil });
  await pending;
  expect(w.caches.delete.mock.calls.map((c) => c[0])).toContain(
    "chrono-public-shell:crono:v11",
  );
  expect(w.caches.delete).not.toHaveBeenCalledWith(
    "chrono-public-shell:root:v11",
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
  expect(w.caches.match).toHaveBeenCalledWith("/crono/offline.html", {
    cacheName: "chrono-public-shell:crono:v11",
  });
  expect(w.cache.addAll).not.toHaveBeenCalled();
});

it.each(["", "/crono"])(
  "%s: leer iconos o fallback después de logout no recrea la caché borrada",
  async (prefix) => {
    const w = worker(prefix);
    w.caches.match.mockResolvedValue(undefined as unknown as Response);
    let pending: Promise<unknown> | undefined;
    const respondWith = (p: Promise<unknown>) => {
      pending = p;
    };
    w.handlers.get("fetch")!({
      request: {
        method: "GET",
        url: `https://chrono.example.invalid${prefix}/icons/icon-192.png`,
        mode: "cors",
      },
      respondWith,
    });
    expect(await ((await pending) as Response).text()).toBe("Respuesta de red");
    expect(w.caches.open).not.toHaveBeenCalled();
    w.fetch.mockRejectedValue(new Error("offline"));
    w.handlers.get("fetch")!({
      request: {
        method: "GET",
        url: `https://chrono.example.invalid${prefix}/inicio`,
        mode: "navigate",
      },
      respondWith,
    });
    expect(((await pending) as Response).status).toBe(503);
    expect(w.caches.open).not.toHaveBeenCalled();
    expect(w.caches.match).toHaveBeenLastCalledWith(`${prefix}/offline.html`, {
      cacheName: `chrono-public-shell:${prefix ? "crono" : "root"}:v11`,
    });
  },
);

it("logout también borra la base IndexedDB de uso sin conexión", async () => {
  const w = worker();
  let pending: Promise<unknown> | undefined;
  w.handlers.get("message")!({
    data: "LOGOUT",
    waitUntil: (p) => {
      pending = p;
    },
  });
  await pending;
  expect(w.deleteDatabase).toHaveBeenCalledWith("crono-offline");
});
it("el lector sin conexión se sirve de la caché pública, nunca de la red autenticada", async () => {
  const w = worker();
  const respond = vi.fn();
  w.handlers.get("fetch")!({
    request: {
      method: "GET",
      url: "https://chrono.example.invalid/offline-reader.js",
      mode: "no-cors",
    },
    respondWith: respond,
  });
  expect(respond).toHaveBeenCalledOnce();
});

it.each(["", "/crono"])(
  "%s: offline CSS reads never recreate a logged-out cache",
  async (prefix) => {
    const w = worker(prefix);
    w.caches.match.mockResolvedValue(undefined as unknown as Response);
    let pending: Promise<unknown> | undefined;
    w.handlers.get("fetch")!({
      request: {
        method: "GET",
        url: `https://chrono.example.invalid${prefix}/offline.css`,
        mode: "no-cors",
      },
      respondWith: (p) => {
        pending = p;
      },
    });
    expect(await ((await pending) as Response).text()).toBe("Respuesta de red");
    expect(w.caches.open).not.toHaveBeenCalled();
  },
);

// V2 etapa 1 (S6): LOGOUT deletes the shell; the next session must rebuild it
// or the offline reader never opens for the new account.
it("ENSURE_SHELL rebuilds the shell that LOGOUT deleted", async () => {
  const w = worker("", false);
  let pending: Promise<unknown> | undefined;
  w.handlers.get("message")!({
    data: "ENSURE_SHELL",
    waitUntil: (p) => {
      pending = p;
    },
  });
  await pending;
  expect(w.cache.addAll).toHaveBeenCalledWith([
    "/offline.html",
    "/offline.css",
    "/offline-reader.js",
    "/icons/icon-192.png",
    "/icons/icon-512.png",
  ]);
});
it("ENSURE_SHELL leaves an intact shell alone", async () => {
  const w = worker("", true);
  let pending: Promise<unknown> | undefined;
  w.handlers.get("message")!({
    data: "ENSURE_SHELL",
    waitUntil: (p) => {
      pending = p;
    },
  });
  await pending;
  expect(w.cache.addAll).not.toHaveBeenCalled();
});
