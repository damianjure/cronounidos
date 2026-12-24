import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EditorSnapshot } from "@/lib/editor/model";

// No DOM in this repo: a tiny hook runtime stands in for React's, enough for
// useState / useRef / useCallback / useEffect (effects run after each render when deps change).
const rt = vi.hoisted(() => {
  type Effect = { deps: unknown[] | undefined; cleanup?: unknown };
  const state = {
    slots: [] as unknown[],
    effects: [] as Effect[],
    index: 0,
    effectIndex: 0,
    render: () => {},
    pending: [] as (() => void)[],
  };
  return state;
});

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useState: (initial: unknown) => {
    const i = rt.index++;
    if (!(i in rt.slots)) rt.slots[i] = initial;
    return [
      rt.slots[i],
      (value: unknown) => {
        rt.slots[i] = value;
        rt.render();
      },
    ];
  },
  useRef: (initial: unknown) => {
    const i = rt.index++;
    if (!(i in rt.slots)) rt.slots[i] = { current: initial };
    return rt.slots[i];
  },
  useCallback: (fn: unknown, deps: unknown[]) => {
    const i = rt.index++;
    const kept = rt.slots[i] as { fn: unknown; deps: unknown[] } | undefined;
    if (!kept || kept.deps.some((d, n) => !Object.is(d, deps[n])))
      rt.slots[i] = { fn, deps };
    return (rt.slots[i] as { fn: unknown }).fn;
  },
  useEffect: (cb: () => void, deps?: unknown[]) => {
    const i = rt.effectIndex++;
    const previous = rt.effects[i];
    const changed =
      !previous ||
      !deps ||
      !previous.deps ||
      deps.some((d, n) => !Object.is(d, previous.deps?.[n]));
    rt.effects[i] = { deps };
    if (changed) rt.pending.push(cb);
  },
}));

import { useEditorBackup } from "@/components/editor/use-editor-backup";
import {
  backupKey,
  clearAllBackups,
  legacyBackupKey,
  serializeBackup,
} from "@/lib/editor/editor-backup";

const USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER_USER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const MEETING = "11111111-1111-4111-8111-111111111111";
const REVISION = "22222222-2222-4222-8222-222222222222";
const now = new Date("2026-11-18T12:00:00Z");

function snapshot(overrides: Partial<EditorSnapshot> = {}): EditorSnapshot {
  return {
    meetingId: MEETING,
    version: 3,
    revisionId: REVISION,
    publishedRevisionId: null,
    metadata: {
      title: "Reunión de prueba",
      date: "2026-12-06",
      startLocalTime: "10:00",
      timezone: "America/Argentina/Buenos_Aires",
      meetingTypeId: null,
      seriesId: null,
    },
    blocks: [],
    ...overrides,
  } as EditorSnapshot;
}
const edited = () =>
  snapshot({ metadata: { ...snapshot().metadata, title: "Editado" } });

type Args = Parameters<typeof useEditorBackup>[0];
let data: Map<string, string>;
let result: ReturnType<typeof useEditorBackup>;
let args: Args;
let onRestore: ReturnType<typeof vi.fn<(snapshot: EditorSnapshot) => void>>;

function run() {
  rt.index = 0;
  rt.effectIndex = 0;
  result = useEditorBackup(args); // eslint-disable-line react-hooks/rules-of-hooks
  const effects = rt.pending.splice(0);
  for (const effect of effects) effect();
}
function start(overrides: Partial<Args> = {}) {
  rt.slots = [];
  rt.effects = [];
  rt.pending = [];
  onRestore = vi.fn<(snapshot: EditorSnapshot) => void>();
  args = {
    enabled: true,
    userId: USER,
    initial: snapshot(),
    snapshot: snapshot(),
    lastSaved: snapshot(),
    dirty: false,
    busy: false,
    suspended: false,
    saveFailed: false,
    onRestore,
    ...overrides,
  };
  rt.render = run;
  run();
}
function update(overrides: Partial<Args>) {
  args = { ...args, ...overrides };
  run();
}

beforeEach(() => {
  data = new Map();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

const store = (user: string, snap: EditorSnapshot, base: EditorSnapshot) =>
  data.set(
    backupKey(user, MEETING),
    serializeBackup(snap, base, now) as string,
  );

describe("hook de la copia local del editor", () => {
  it("ofrece la copia de esta persona hecha sobre la versión actual", () => {
    store(USER, edited(), snapshot());
    start();
    expect(result.offered?.metadata.title).toBe("Editado");
    expect(result.stale).toBe(false);
  });

  it("restaurar entrega la copia sin guardar nada y la deja hasta guardar", () => {
    store(USER, edited(), snapshot());
    start();
    // The editor marks the restored snapshot as unsaved changes in the same
    // batch that closes the offer.
    onRestore.mockImplementation(() => {
      args = { ...args, dirty: true, snapshot: edited() };
    });
    result.restore();
    expect(onRestore).toHaveBeenCalledWith(
      expect.objectContaining({ meetingId: MEETING }),
    );
    expect(result.offered).toBeNull();
    expect(data.has(backupKey(USER, MEETING))).toBe(true);
    // Saving them clears the copy.
    update({ dirty: false, lastSaved: edited() });
    expect(data.has(backupKey(USER, MEETING))).toBe(false);
  });

  it("descartar la oferta borra la copia", () => {
    store(USER, edited(), snapshot());
    start();
    result.discard();
    expect(result.offered).toBeNull();
    expect(data.has(backupKey(USER, MEETING))).toBe(false);
  });

  it("si otra persona guardó, avisa en vez de borrar en silencio", () => {
    store(USER, edited(), snapshot({ version: 2 }));
    start({ initial: snapshot({ version: 3 }) });
    expect(result.stale).toBe(true);
    expect(result.offered).toBeNull();
    expect(data.has(backupKey(USER, MEETING))).toBe(true);
    expect(onRestore).not.toHaveBeenCalled();
  });

  it("descartar el aviso borra la copia y vuelve a la normalidad", () => {
    store(USER, edited(), snapshot({ version: 2 }));
    start({ initial: snapshot({ version: 3 }) });
    result.discard();
    expect(result.stale).toBe(false);
    expect(data.has(backupKey(USER, MEETING))).toBe(false);
  });

  it("mientras el aviso está abierto no escribe encima de la copia", () => {
    store(USER, edited(), snapshot({ version: 2 }));
    start({ initial: snapshot({ version: 3 }) });
    const before = data.get(backupKey(USER, MEETING));
    update({ dirty: true, saveFailed: true, snapshot: edited() });
    expect(data.get(backupKey(USER, MEETING))).toBe(before);
  });

  it("no ve la copia de otra persona y no la toca", () => {
    store(OTHER_USER, edited(), snapshot());
    start();
    expect(result.offered).toBeNull();
    expect(result.stale).toBe(false);
    expect(data.has(backupKey(OTHER_USER, MEETING))).toBe(true);
  });

  it("borra al abrir la copia con la clave anterior y no la ofrece", () => {
    data.set(
      legacyBackupKey(MEETING),
      serializeBackup(edited(), snapshot(), now) as string,
    );
    start();
    expect(result.offered).toBeNull();
    expect(data.has(legacyBackupKey(MEETING))).toBe(false);
  });

  it("escribe bajo la clave de la persona con un guardado fallido y borra al guardar", () => {
    start();
    update({ dirty: true, saveFailed: true, snapshot: edited() });
    expect(data.has(backupKey(USER, MEETING))).toBe(true);
    expect(data.has(legacyBackupKey(MEETING))).toBe(false);
    update({ dirty: false, saveFailed: false });
    expect(data.has(backupKey(USER, MEETING))).toBe(false);
  });

  it("sin persona o en la demostración no lee ni escribe", () => {
    store(USER, edited(), snapshot());
    start({ userId: null });
    update({ dirty: true, saveFailed: true, snapshot: edited() });
    expect(result.offered).toBeNull();
    start({ enabled: false });
    update({ dirty: true, saveFailed: true, snapshot: edited() });
    expect(result.offered).toBeNull();
    expect(data.size).toBe(1);
  });

  const titled = (title: string, base = snapshot()) => ({
    ...base,
    metadata: { ...base.metadata, title },
  });
  /** Every stored title of this person, whatever slot it is in. */
  const storedTitles = () =>
    [...data.entries()]
      .filter(([key]) => key.startsWith(backupKey(USER, MEETING)))
      .map(([, raw]) => JSON.parse(raw).snapshot.metadata.title as string)
      .sort();
  const typeNew = () =>
    update({ dirty: true, saveFailed: true, snapshot: titled("Nuevo") });

  it("con la oferta abierta, lo nuevo tiene su copia y la anterior sigue", () => {
    store(USER, edited(), snapshot());
    start();
    typeNew();
    expect(storedTitles()).toEqual(["Editado", "Nuevo"]);
    expect(result.offered?.metadata.title).toBe("Editado");
  });

  it("con el aviso de otra persona abierto, lo nuevo también tiene copia", () => {
    store(USER, edited(), snapshot({ version: 2 }));
    start({ initial: snapshot({ version: 3 }) });
    typeNew();
    expect(storedTitles()).toEqual(["Editado", "Nuevo"]);
    result.discard();
    expect(storedTitles()).toEqual(["Nuevo"]);
  });

  it("cerrar sin elegir ofrece las dos, una después de la otra", () => {
    store(USER, edited(), snapshot());
    start();
    typeNew();
    start();
    expect(result.offered?.metadata.title).toBe("Editado");
    result.discard();
    expect(result.offered?.metadata.title).toBe("Nuevo");
    result.discard();
    expect(result.offered).toBeNull();
    expect(storedTitles()).toEqual([]);
  });

  it("un guardado propio con la oferta abierta no borra la copia anterior", () => {
    store(USER, edited(), snapshot());
    start();
    const saved = titled("Nuevo", snapshot({ version: 4 }));
    typeNew();
    update({
      dirty: false,
      saveFailed: false,
      snapshot: saved,
      lastSaved: saved,
    });
    expect(result.offered?.metadata.title).toBe("Editado");
    // It can still be saved: it now sits on top of the saved version.
    expect(result.offered?.version).toBe(4);
    expect(storedTitles()).toEqual(["Editado"]);
    // And it is offered again, not reported as somebody else's change.
    start({ initial: saved, snapshot: saved, lastSaved: saved });
    expect(result.stale).toBe(false);
    expect(result.offered?.metadata.title).toBe("Editado");
  });

  it("restaurar pisa la copia de lo nuevo solo cuando se elige", () => {
    store(USER, edited(), snapshot());
    start();
    typeNew();
    onRestore.mockImplementation((restored) => {
      args = { ...args, snapshot: restored };
    });
    result.restore();
    expect(storedTitles()).toEqual(["Editado"]);
  });

  it("con las cinco copias esperando respuesta, lo nuevo no pisa ninguna", () => {
    ["A", "B", "C", "D", "E"].forEach((title, slot) =>
      data.set(
        backupKey(USER, MEETING, slot),
        serializeBackup(titled(title), snapshot(), now) as string,
      ),
    );
    start();
    typeNew();
    expect(storedTitles()).toEqual(["A", "B", "C", "D", "E"]);
    expect(result.offered?.metadata.title).toBe("A");
    // Choosing one frees its place, and what is being edited takes it.
    result.discard();
    expect(storedTitles()).toEqual(["B", "C", "D", "E", "Nuevo"]);
  });

  it("cerrar sesión borra todas las copias", () => {
    store(USER, edited(), snapshot());
    start();
    typeNew();
    expect(data.size).toBe(2);
    clearAllBackups({
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => void data.set(k, v),
      removeItem: (k) => void data.delete(k),
      key: (i) => [...data.keys()][i] ?? null,
      get length() {
        return data.size;
      },
    });
    expect(data.size).toBe(0);
  });
});
