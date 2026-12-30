import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { it, expect } from "vitest";
import brand from "@/lib/brand.json";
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
const NOTE = "Para responder o ver el vivo necesitás conexión.";
const withNote = () => {
  const note = doc.createElement("p");
  note.textContent = NOTE;
  return { note, d: { ...doc, getElementById: () => note } };
};
const all = (n: Node, tag: string): Node[] => [
  ...(n.tag === tag ? [n] : []),
  ...n.children.flatMap((c) => all(c, tag)),
];
const texts = (n: Node) => flat(n).split("\n").filter(Boolean);
const render = (snap: unknown) => {
  const r = root();
  const { note, d } = withNote();
  expect(reader().render(d, r, snap, Date.parse(synced) + 1000)).toBe(true);
  return { r, note };
};
it("puts the copy date in the single sentence, without a sync card", () => {
  const { r, note } = render(snapshot);
  expect(note.textContent).toBe(`Copia guardada el 01/10, 12:00. ${NOTE}`);
  expect(flat(r)).not.toContain("Última sincronización");
  expect(flat(r)).not.toContain("Solo lectura");
  const html = readFileSync("public/offline.html", "utf8");
  expect(html.match(/Solo lectura/g)).toHaveLength(1);
  expect(html).toContain(`id="offline-note">${NOTE}</p>`);
  expect(html.indexOf(">Reintentar</a>")).toBeGreaterThan(html.indexOf(NOTE));
  expect(html.indexOf(">Reintentar</a>")).toBeLessThan(
    html.indexOf('id="offline-data"'),
  );
});
it("groups my assignments in one card per meeting", () => {
  const snap = structuredClone(snapshot);
  const [first] = snap.mine;
  snap.mine = [
    { ...first, activity: "Bienvenida", status: "confirmed" },
    {
      ...first,
      meeting_id: "10000000-0000-4000-8000-000000000002",
      title: "Ensayo",
    },
    { ...first, activity: null, role: "Sonido" },
  ];
  const { r } = render(snap);
  expect(r.children[0]).toMatchObject({ tag: "h2" });
  expect(texts(r.children[0])).toEqual(["Lo mío"]);
  const cards = all(r, "section").slice(0, 2);
  expect(texts(cards[0])).toEqual([
    "Domingo",
    "Dom 07/10 · 10:30",
    "Bienvenida",
    "Cámaras · Media",
    "Confirmado",
    "Sonido",
    "Media",
    "Pendiente",
  ]);
  expect(all(cards[0], "li")).toHaveLength(2);
  expect(texts(cards[1])).toContain("Ensayo");
  expect(all(cards[1], "li")).toHaveLength(1);
});
it("shows programs in columns and the setlist with its artist", () => {
  const snap = structuredClone(snapshot);
  snap.meetings[0].blocks.push({
    name: "",
    start: "10:50",
    durationSeconds: 300,
    free: true,
    songs: [],
  });
  const { r } = render(snap);
  expect(all(r, "h2").map((n) => n.text)).toEqual([
    "Lo mío",
    "Programas guardados",
  ]);
  const card = all(r, "section")[1];
  expect(all(card, "h3").map((n) => n.text)).toEqual(["Reunión ficticia"]);
  expect(all(card, "h4").map((n) => n.text)).toEqual(["Setlist"]);
  expect(texts(card)[1]).toBe("Dom 07/10");
  expect(all(card, "li").map(texts)).toEqual([
    ["10:30", "Alabanza", "20 min"],
    ["10:50", "Libre", "5 min"],
    ["Canción (G)", "Artista"],
  ]);
});
it("keeps the empty notice and drops the programs title without meetings", () => {
  const { r } = render({ ...snapshot, mine: [], meetings: [] });
  expect(texts(r)).toEqual(["Lo mío", "No tenés asignaciones guardadas."]);
});
it("hides the copy date again when the copy cannot be shown", () => {
  const api = reader();
  const r = root();
  const { note, d } = withNote();
  api.render(d, r, snapshot, Date.parse(synced));
  api.render(d, r, null, Date.parse(synced));
  expect(note.textContent).toBe(NOTE);
  expect(texts(r)).toEqual([
    "No hay datos guardados en este dispositivo. Conectate para cargarlos.",
  ]);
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

it("offline.html carries the same logo as the app, named once", () => {
  const html = readFileSync("public/offline.html", "utf8");
  const header = html.match(/<header[\s\S]*?<\/header>/)![0];
  for (const d of [...brand.symbol.bars, brand.name.d])
    expect(header.split(`d="${d}"`)).toHaveLength(2);
  expect(header.match(/aria-hidden="true"/g)).toHaveLength(2);
  expect(header.replace(/<[^>]+>/g, "").trim()).toBe("Crono US");
  expect(readFileSync("src/app/offline.css/layout.css", "utf8")).toContain(
    ".brand-mark path:last-child { stroke: var(--brand-next); }",
  );
});

it("an open offline view hides on logout/user switch, lost storage, expiry and pagehide", () => {
  const sandbox: Record<string, unknown> = {};
  sandbox.self = sandbox;
  runInNewContext(source, sandbox);
  const api = sandbox.CronoOfflineReader as {
    watch: (
      d: unknown,
      r: unknown,
      s: unknown,
      env: unknown,
    ) => { check(): boolean };
  };
  const binding = `${snapshot.userId}:${snapshot.syncedAt}`;
  const listeners = new Map<string, () => void>();
  let grant: string | null = `${binding}|`;
  let now = Date.parse(synced);
  let denied = false;
  const d = {
    ...doc,
    cookie: `crono-offline-identity-root=${encodeURIComponent(binding)}`,
    visibilityState: "visible",
    addEventListener: (key: string, cb: () => void) => listeners.set(key, cb),
  };
  const r = root();
  api.watch(d, r, snapshot, {
    prefix: "",
    now: () => now,
    storage: {
      getItem: () => {
        if (denied) throw new Error("denied");
        return grant;
      },
    },
    window: {
      addEventListener: (key: string, cb: () => void) => listeners.set(key, cb),
      setInterval: (cb: () => void) => {
        listeners.set("tick", cb);
        return 1;
      },
      clearInterval: () => {},
    },
  });
  expect(flat(r)).toContain("Reunión ficticia");
  grant = null;
  listeners.get("storage")!();
  expect(flat(r)).not.toContain("Reunión ficticia");
  grant = `${binding}|`;
  listeners.get("focus")!();
  expect(flat(r)).toContain("Reunión ficticia");
  d.cookie = "";
  listeners.get("tick")!();
  expect(flat(r)).not.toContain("Reunión ficticia");
  d.cookie = `crono-offline-identity-root=${encodeURIComponent(binding)}`;
  denied = true;
  listeners.get("tick")!();
  expect(flat(r)).not.toContain("Reunión ficticia");
  denied = false;
  listeners.get("tick")!();
  expect(flat(r)).toContain("Reunión ficticia");
  d.visibilityState = "hidden";
  listeners.get("visibilitychange")!();
  expect(flat(r)).not.toContain("Reunión ficticia");
  d.visibilityState = "visible";
  listeners.get("visibilitychange")!();
  expect(flat(r)).toContain("Reunión ficticia");
  listeners.get("pagehide")!();
  expect(flat(r)).not.toContain("Reunión ficticia");
  now += OFFLINE_TTL_MS;
  listeners.get("pageshow")!();
  expect(flat(r)).not.toContain("Reunión ficticia");
});
