import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { it, expect } from "vitest";
import {
  projectAgenda,
  OFFLINE_TTL_MS,
  offlineSnapshot,
} from "@/lib/offline/model";

type Node = { tag: string; text: string; children: Node[] };
const doc = {
  createElement: (
    tag: string,
  ): Node & {
    textContent: string;
    appendChild(n: Node): void;
  } => {
    const node = {
      tag,
      children: [] as Node[],
      _text: "",
      get textContent() {
        return this._text;
      },
      set textContent(v: string) {
        this._text = v;
        if (v === "") this.children = [];
      },
      get text() {
        return this._text;
      },
      appendChild(n: Node) {
        this.children.push(n);
      },
    };
    return node as never;
  },
};
const source = readFileSync("public/offline-reader.js", "utf8");
function reader() {
  const sandbox: Record<string, unknown> = { Date, Object, Math, isFinite };
  sandbox.self = sandbox;
  runInNewContext(source, sandbox);
  return sandbox.CronoOfflineReader as {
    expired(at: string, now: number): boolean;
    render(d: unknown, root: unknown, s: unknown, now: number): boolean;
  };
}
const flat = (n: Node): string => [n.text, ...n.children.map(flat)].join("\n");
const synced = "2029-10-01T15:00:00.000Z";
const snapshot = offlineSnapshot.parse({
  version: 1,
  userId: "20000000-0000-4000-8000-000000000001",
  syncedAt: synced,
  mine: [
    {
      assignment_id: "00000000-0000-4000-8000-000000000001",
      meeting_id: "10000000-0000-4000-8000-000000000001",
      title: "Domingo",
      starts_at: "2029-10-07T13:30:00+00:00",
      ends_at: "2029-10-07T15:00:00+00:00",
      team: "Media",
      role: "Cámaras",
      activity: null,
      status: "pending",
    },
  ],
  meetings: [
    projectAgenda({
      meetingId: "10000000-0000-4000-8000-000000000001",
      title: "Reunión ficticia",
      date: "2029-10-07",
      status: "published",
      draft: false,
      hasDraft: false,
      canEdit: false,
      blocks: [
        {
          id: "b",
          name: "Alabanza",
          start: "10:30",
          durationSeconds: 1200,
          people: [],
          teams: [],
          sections: [
            {
              title: "Canciones",
              items: [{ id: "s", title: "Canción (G)", text: "Artista" }],
            },
          ],
        },
      ],
    }),
  ],
});
const root = () =>
  doc.createElement("div") as unknown as Node & { textContent: string };
it("renders mine, program, repertoire and the last sync time from a valid snapshot", () => {
  const r = root();
  expect(reader().render(doc, r, snapshot, Date.parse(synced) + 1000)).toBe(
    true,
  );
  const text = flat(r);
  expect(text).toContain("Última sincronización");
  expect(text).toContain("Lo mío");
  expect(text).toContain("Cámaras · Media");
  expect(text).toContain("Reunión ficticia · 07/10/2029");
  expect(text).toContain("10:30 Alabanza (20 min)");
  expect(text).toContain("Repertorio");
  expect(text).toContain("Canción (G) — Artista");
});
it("shows nothing but a notice when the copy is missing, expired or from the future", () => {
  const api = reader();
  for (const [snap, now] of [
    [null, Date.parse(synced)],
    [snapshot, Date.parse(synced) + OFFLINE_TTL_MS],
    [snapshot, Date.parse(synced) - 6 * 60 * 1000],
  ] as const) {
    const r = root();
    expect(api.render(doc, r, snap, now)).toBe(false);
    expect(flat(r)).toContain("No hay datos guardados");
    expect(flat(r)).not.toContain("Reunión ficticia");
  }
});
it("expiry rule matches the app's (7 days)", () => {
  expect(
    reader().expired(synced, Date.parse(synced) + OFFLINE_TTL_MS - 1),
  ).toBe(false);
  expect(reader().expired(synced, Date.parse(synced) + OFFLINE_TTL_MS)).toBe(
    true,
  );
});
it("never injects HTML: only textContent is used", () => {
  expect(source).not.toMatch(
    /innerHTML|outerHTML|insertAdjacentHTML|document\.write/,
  );
  const r = root();
  const hostile = structuredClone(snapshot);
  hostile.meetings[0].title = "<img src=x onerror=alert(1)>";
  reader().render(doc, r, hostile, Date.parse(synced));
  expect(flat(r)).toContain("<img src=x onerror=alert(1)>");
});
it("offline.html keeps the public copy honest and loads the reader", () => {
  const html = readFileSync("public/offline.html", "utf8");
  expect(html).toContain('id="offline-data"');
  expect(html).toContain("offline-reader.js");
  expect(html).not.toContain("no guardamos reuniones");
});
