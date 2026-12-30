import assert from "node:assert/strict";

// Uses the real static assets, HTTP origin, SW, cookies and IndexedDB. Identity
// issuance is a fixture, not a substitute for the authenticated backend suite.
export async function checkOfflineBrowser(page, origin, prefix = "") {
  assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.ok(["", "/crono"].includes(prefix));
  const context = page.context();
  const base = `${origin}${prefix}`;
  const key = `crono-offline-identity-${prefix ? "crono" : "root"}`;
  const a = "20000000-0000-4000-8000-000000000001";
  const b = "20000000-0000-4000-8000-000000000002";
  const checked = [];
  const snapshot = (userId, title, age = 0) => ({
    version: 1,
    userId,
    syncedAt: new Date(Date.now() - age).toISOString(),
    mine: [],
    meetings: [
      {
        id: "10000000-0000-4000-8000-000000000001",
        title,
        date: "2029-10-07",
        blocks: [
          {
            name: "Actividad ficticia",
            start: "10:00",
            durationSeconds: 60,
            songs: [],
          },
        ],
      },
    ],
  });
  async function store(target, value) {
    await target.evaluate(async (value) => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open("crono-offline", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("kv");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      });
      try {
        await new Promise((resolve, reject) => {
          const tx = db.transaction("kv", "readwrite");
          tx.objectStore("kv").put(value, "snapshot");
          tx.oncomplete = resolve;
          tx.onerror = tx.onabort = () => reject(tx.error);
        });
      } finally {
        db.close();
      }
    }, value);
  }
  async function bind(target, value, epoch = "browser-fixture") {
    const identity = `${value.userId}:${value.syncedAt}`;
    await context.addCookies([
      {
        name: key,
        value: encodeURIComponent(identity),
        url: `${base}/`,
        sameSite: "Strict",
      },
      {
        name: `${key}-auth-epoch`,
        value: epoch,
        url: `${base}/`,
        sameSite: "Strict",
      },
    ]);
    await target.evaluate(
      ({ key, identity, epoch }) =>
        localStorage.setItem(`${key}-grant`, `${identity}|${epoch}`),
      { key, identity, epoch },
    );
  }
  async function visible(target, title) {
    await target.waitForFunction(
      (title) =>
        document.getElementById("offline-data")?.textContent?.includes(title),
      title,
    );
  }
  async function hidden(target, title) {
    await target.waitForFunction(
      (title) =>
        !document.getElementById("offline-data")?.textContent?.includes(title),
      title,
    );
  }
  await page.goto(`${base}/offline.html`);
  await page.evaluate(async (prefix) => {
    await navigator.serviceWorker.register(`${prefix}/sw.js`, {
      scope: `${prefix}/`,
    });
    await navigator.serviceWorker.ready;
  }, prefix);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const ownCache = await page.evaluate(
    async (prefix) =>
      (await caches.keys()).includes(
        `chrono-public-shell:${prefix ? "crono" : "root"}:v10`,
      ),
    prefix,
  );
  assert.equal(ownCache, true);
  const first = snapshot(a, "COPIA A FICTICIA");
  await store(page, first);
  await context.setOffline(true);
  try {
    await page.reload();
    await page.waitForFunction(() =>
      document
        .getElementById("offline-data")
        ?.textContent?.includes("No hay datos guardados"),
    );
    await hidden(page, first.meetings[0].title);
    checked.push("legacy/unbound snapshot hidden");

    await bind(page, first);
    await page.reload();
    await visible(page, first.meetings[0].title);
    assert.equal(
      await page.evaluate(async (prefix) => {
        try {
          await fetch(`${prefix}/api/offline/snapshot`, { cache: "no-store" });
          return false;
        } catch {
          return true;
        }
      }, prefix),
      true,
    );
    checked.push(
      "bound snapshot readable with actual network offline and SW v8",
    );

    // Changing only the current binding must not reveal a previous user's copy.
    const second = snapshot(b, "COPIA B FICTICIA");
    await context.addCookies([
      {
        name: key,
        value: encodeURIComponent(`${b}:${second.syncedAt}`),
        url: `${base}/`,
        sameSite: "Strict",
      },
    ]);
    await hidden(page, first.meetings[0].title);
    checked.push("account mismatch hides an already-open copy");

    await bind(page, first);
    await visible(page, first.meetings[0].title);
    const other = await context.newPage();
    try {
      await other.goto(`${base}/offline.html`);
      await visible(other, first.meetings[0].title);
      // Keep a connection open to reproduce an honestly blocked database delete.
      await other.evaluate(async () => {
        window.offlineHeldDb = await new Promise((resolve, reject) => {
          const r = indexedDB.open("crono-offline", 1);
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => reject(r.error);
        });
      });
      await other.evaluate(
        ({ key, prefix }) => {
          localStorage.setItem(`${key}-epoch`, "logout-in-other-tab");
          localStorage.removeItem(`${key}-grant`);
          document.cookie = `${key}=; Path=${prefix || "/"}; Max-Age=0; SameSite=Strict`;
        },
        { key, prefix },
      );
      await hidden(page, first.meetings[0].title);
      await hidden(other, first.meetings[0].title);
      const blocked = await page.evaluate(
        () =>
          new Promise((resolve) => {
            const r = indexedDB.deleteDatabase("crono-offline");
            r.onblocked = () => resolve(true);
            r.onsuccess = () => resolve(false);
            r.onerror = () => resolve(false);
          }),
      );
      assert.equal(blocked, true);
      await page.reload();
      await hidden(page, first.meetings[0].title);
      checked.push(
        "cross-tab logout hides even while physical IDB deletion is blocked",
      );
      await other.evaluate(() => window.offlineHeldDb.close());
    } finally {
      await other.close();
    }

    await store(page, second);
    await bind(page, second, "new-session");
    await page.reload();
    await visible(page, second.meetings[0].title);
    await hidden(page, first.meetings[0].title);
    checked.push("new account sees only its own replacement copy");

    // A late old binding cookie cannot bypass the separately rotated Auth epoch.
    await context.addCookies([
      {
        name: `${key}-auth-epoch`,
        value: "revoked-session",
        url: `${base}/`,
        sameSite: "Strict",
      },
    ]);
    await hidden(page, second.meetings[0].title);
    checked.push("server auth epoch change invalidates old grant");

    const expired = snapshot(
      b,
      "COPIA VENCIDA FICTICIA",
      8 * 24 * 60 * 60 * 1000,
    );
    await store(page, expired);
    await bind(page, expired);
    await page.reload();
    await page.waitForFunction(() =>
      document
        .getElementById("offline-data")
        ?.textContent?.includes("No hay datos guardados"),
    );
    await hidden(page, expired.meetings[0].title);
    checked.push("expired copy not rendered");

    await store(page, second);
    await bind(page, second);
    await page.addInitScript(() => {
      Storage.prototype.getItem = () => {
        throw new Error("Storage disabled by test");
      };
    });
    await page.reload();
    await page.waitForFunction(() =>
      document
        .getElementById("offline-data")
        ?.textContent?.includes("No hay datos guardados"),
    );
    await hidden(page, second.meetings[0].title);
    checked.push("blocked localStorage fails closed in a real browser");
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    const noCookies = await context.newPage();
    try {
      await noCookies.addInitScript(() => {
        Object.defineProperty(Document.prototype, "cookie", {
          get() {
            throw new Error("Cookies disabled by test");
          },
        });
      });
      await noCookies.goto(`${base}/offline.html`);
      await noCookies.waitForFunction(() =>
        document
          .getElementById("offline-data")
          ?.textContent?.includes("No hay datos guardados"),
      );
      await hidden(noCookies, second.meetings[0].title);
      checked.push("blocked cookies fail closed independently of localStorage");
    } finally {
      await noCookies.close();
    }
    return checked;
  } finally {
    await context.setOffline(false);
  }
}
