import { describe, expect, it } from "vitest";
import {
  BACKUP_MAX_CHARS,
  backupKey,
  clearAllBackups,
  clearBackup,
  clearLegacyBackup,
  decideBackup,
  legacyBackupKey,
  readBackup,
  rebaseSnapshot,
  serializeBackup,
  shouldWriteBackup,
  writeBackup,
  type BackupStorage,
  type SweepableStorage,
} from "@/lib/editor/editor-backup";
import type { EditorSnapshot } from "@/lib/editor/model";

const USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER_USER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const MEETING = "11111111-1111-4111-8111-111111111111";
const REVISION = "22222222-2222-4222-8222-222222222222";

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

function memoryStorage(): SweepableStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
    key: (index) => [...data.keys()][index] ?? null,
    get length() {
      return data.size;
    },
  };
}

const throwing: BackupStorage = {
  getItem: () => {
    throw new Error("denied");
  },
  setItem: () => {
    throw new DOMException("quota", "QuotaExceededError");
  },
  removeItem: () => {
    throw new Error("denied");
  },
};

const now = new Date("2026-11-18T12:00:00Z");

describe("copia local del editor: cuándo escribir", () => {
  const base = {
    dirty: true,
    busy: false,
    suspended: false,
    saveFailed: false,
    demo: false,
    backupActive: false,
  };
  it("escribe con cambios sin guardar y la hoja abierta o un guardado fallido", () => {
    expect(shouldWriteBackup({ ...base, suspended: true })).toBe(true);
    expect(shouldWriteBackup({ ...base, saveFailed: true })).toBe(true);
    expect(shouldWriteBackup({ ...base, busy: true })).toBe(true);
  });
  it("no escribe sin cambios, aunque haya un fallo o la hoja esté abierta", () => {
    expect(
      shouldWriteBackup({
        ...base,
        dirty: false,
        suspended: true,
        saveFailed: true,
        busy: true,
      }),
    ).toBe(false);
  });
  it("no escribe en el caso normal: el autoguardado ya lo cubre", () => {
    expect(shouldWriteBackup(base)).toBe(false);
  });
  it("nunca escribe en la demostración", () => {
    expect(
      shouldWriteBackup({
        ...base,
        demo: true,
        suspended: true,
        saveFailed: true,
        backupActive: true,
      }),
    ).toBe(false);
  });
  it("una vez escrita, la copia se mantiene al día mientras haya cambios", () => {
    expect(shouldWriteBackup({ ...base, backupActive: true })).toBe(true);
  });
});

describe("copia local del editor: serializar y validar", () => {
  it("serializa con esquema versionado, base, fecha y snapshot", () => {
    const raw = serializeBackup(
      snapshot({ metadata: { ...snapshot().metadata, title: "Editado" } }),
      snapshot(),
      now,
    );
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw as string);
    expect(parsed.schema).toBe(1);
    expect(parsed.meetingId).toBe(MEETING);
    expect(parsed.base).toEqual({ version: 3, revisionId: REVISION });
    expect(parsed.savedAt).toBe(now.toISOString());
    expect(parsed.snapshot.metadata.title).toBe("Editado");
  });

  it("respeta un tope de tamaño: demasiado grande no se serializa", () => {
    const big = snapshot({
      metadata: {
        ...snapshot().metadata,
        title: "x".repeat(BACKUP_MAX_CHARS + 1),
      },
    });
    expect(serializeBackup(big, snapshot(), now)).toBeNull();
  });

  it("lee de vuelta lo que escribió", () => {
    const storage = memoryStorage();
    const edited = snapshot({
      metadata: { ...snapshot().metadata, title: "Editado" },
    });
    writeBackup(storage, USER, edited, snapshot(), now);
    expect(storage.data.has(backupKey(USER, MEETING))).toBe(true);
    const read = readBackup(storage, USER, MEETING);
    expect(read?.snapshot.metadata.title).toBe("Editado");
  });

  it("una copia demasiado grande borra la anterior en vez de dejarla vieja", () => {
    const storage = memoryStorage();
    writeBackup(storage, USER, snapshot(), snapshot(), now);
    writeBackup(
      storage,
      USER,
      snapshot({
        metadata: {
          ...snapshot().metadata,
          title: "x".repeat(BACKUP_MAX_CHARS + 1),
        },
      }),
      snapshot(),
      now,
    );
    expect(storage.data.has(backupKey(USER, MEETING))).toBe(false);
  });

  it("ignora JSON roto, esquema desconocido y snapshot inválido", () => {
    const storage = memoryStorage();
    const key = backupKey(USER, MEETING);
    storage.data.set(key, "{no es json");
    expect(readBackup(storage, USER, MEETING)).toBeNull();
    storage.data.set(
      key,
      JSON.stringify({
        schema: 99,
        meetingId: MEETING,
        base: { version: 3, revisionId: REVISION },
        savedAt: now.toISOString(),
        snapshot: snapshot(),
      }),
    );
    expect(readBackup(storage, USER, MEETING)).toBeNull();
    storage.data.set(
      key,
      JSON.stringify({
        schema: 1,
        meetingId: MEETING,
        base: { version: 3, revisionId: REVISION },
        savedAt: now.toISOString(),
        snapshot: { meetingId: MEETING },
      }),
    );
    expect(readBackup(storage, USER, MEETING)).toBeNull();
  });

  it("ignora una copia que pertenece a otra reunión", () => {
    const storage = memoryStorage();
    writeBackup(storage, USER, snapshot(), snapshot(), now);
    const other = "33333333-3333-4333-8333-333333333333";
    storage.data.set(
      backupKey(USER, other),
      storage.data.get(backupKey(USER, MEETING)) as string,
    );
    expect(readBackup(storage, USER, other)).toBeNull();
  });

  it("un error de almacenamiento (cuota, modo privado, sin storage) no lanza", () => {
    expect(() =>
      writeBackup(throwing, USER, snapshot(), snapshot(), now),
    ).not.toThrow();
    expect(readBackup(throwing, USER, MEETING)).toBeNull();
    expect(() => clearBackup(throwing, USER, MEETING)).not.toThrow();
    expect(() =>
      writeBackup(null, USER, snapshot(), snapshot(), now),
    ).not.toThrow();
    expect(readBackup(null, USER, MEETING)).toBeNull();
    expect(() => clearBackup(null, USER, MEETING)).not.toThrow();
  });

  it("clearBackup borra la copia de esa reunión", () => {
    const storage = memoryStorage();
    writeBackup(storage, USER, snapshot(), snapshot(), now);
    clearBackup(storage, USER, MEETING);
    expect(storage.data.size).toBe(0);
  });
});

describe("copia local del editor: qué hacer al abrir", () => {
  const edited = snapshot({
    metadata: { ...snapshot().metadata, title: "Editado" },
  });

  it("sin copia no hace nada", () => {
    expect(decideBackup(null, snapshot())).toEqual({ action: "none" });
  });

  it("copia válida y distinta con la misma base: ofrece restaurar", () => {
    const raw = serializeBackup(edited, snapshot(), now) as string;
    const decision = decideBackup(raw, snapshot());
    expect(decision.action).toBe("offer");
    if (decision.action === "offer")
      expect(decision.snapshot.metadata.title).toBe("Editado");
  });

  it("copia idéntica al snapshot cargado: no avisa y se borra", () => {
    const raw = serializeBackup(snapshot(), snapshot(), now) as string;
    expect(decideBackup(raw, snapshot())).toEqual({ action: "clear" });
  });

  it("el orden de las claves no cuenta como diferencia", () => {
    const reordered = JSON.parse(JSON.stringify(snapshot()));
    const { metadata, ...rest } = reordered;
    const raw = serializeBackup(
      { metadata, ...rest } as EditorSnapshot,
      snapshot(),
      now,
    ) as string;
    expect(decideBackup(raw, snapshot())).toEqual({ action: "clear" });
  });

  it("base distinta (alguien más guardó): no restaura y avisa en vez de borrar", () => {
    const raw = serializeBackup(
      edited,
      snapshot({ version: 2 }),
      now,
    ) as string;
    expect(decideBackup(raw, snapshot({ version: 3 }))).toEqual({
      action: "stale",
    });
    const otherRevision = serializeBackup(
      edited,
      snapshot({ revisionId: "44444444-4444-4444-8444-444444444444" }),
      now,
    ) as string;
    expect(decideBackup(otherRevision, snapshot())).toEqual({
      action: "stale",
    });
  });

  it("copia rota o de esquema desconocido: no ofrece nada y se borra", () => {
    expect(decideBackup("{roto", snapshot())).toEqual({
      action: "clear",
    });
    expect(decideBackup(JSON.stringify({ schema: 2 }), snapshot())).toEqual({
      action: "clear",
    });
  });
});

describe("copia local del editor: aislada por persona", () => {
  it("la clave lleva a la persona y a la reunión", () => {
    expect(backupKey(USER, MEETING)).toBe(
      `crono:editor-backup:${USER}:${MEETING}`,
    );
    expect(backupKey(USER, MEETING)).not.toBe(backupKey(OTHER_USER, MEETING));
  });

  it("otra persona en el mismo navegador no ve la copia de la primera", () => {
    const storage = memoryStorage();
    writeBackup(storage, USER, snapshot(), snapshot(), now);
    expect(readBackup(storage, USER, MEETING)).not.toBeNull();
    expect(readBackup(storage, OTHER_USER, MEETING)).toBeNull();
  });

  it("clearBackup de una persona no toca la copia de otra", () => {
    const storage = memoryStorage();
    writeBackup(storage, USER, snapshot(), snapshot(), now);
    writeBackup(storage, OTHER_USER, snapshot(), snapshot(), now);
    clearBackup(storage, USER, MEETING);
    expect(storage.data.has(backupKey(OTHER_USER, MEETING))).toBe(true);
  });

  it("la clave anterior (solo la reunión) nunca se lee y se puede borrar", () => {
    const storage = memoryStorage();
    storage.data.set(legacyBackupKey(MEETING), "{}");
    expect(readBackup(storage, USER, MEETING)).toBeNull();
    clearLegacyBackup(storage, MEETING);
    expect(storage.data.size).toBe(0);
    expect(() => clearLegacyBackup(throwing, MEETING)).not.toThrow();
    expect(() => clearLegacyBackup(null, MEETING)).not.toThrow();
  });
});

describe("copia local del editor: barrido al cerrar sesión", () => {
  it("borra todas las copias, de cualquier persona y reunión, y las claves viejas", () => {
    const storage = memoryStorage();
    const other = "33333333-3333-4333-8333-333333333333";
    writeBackup(storage, USER, snapshot(), snapshot(), now);
    writeBackup(
      storage,
      OTHER_USER,
      snapshot({ meetingId: other }),
      snapshot({ meetingId: other }),
      now,
    );
    storage.data.set(legacyBackupKey(MEETING), "{}");
    storage.data.set("crono:otra-cosa", "se queda");
    clearAllBackups(storage);
    expect([...storage.data.keys()]).toEqual(["crono:otra-cosa"]);
  });

  it("no lanza sin storage ni con un storage que falla", () => {
    expect(() => clearAllBackups(null)).not.toThrow();
    const broken = {
      ...throwing,
      length: 1,
      key: () => {
        throw new Error("denied");
      },
    } as SweepableStorage;
    expect(() => clearAllBackups(broken)).not.toThrow();
  });
});

describe("copia local del editor: sobre lo que la persona ya guardó", () => {
  const person = (assignmentId: string | null, personId: string) => ({
    assignmentId,
    personId,
    teamId: null,
    roleId: null,
  });
  const block = (
    id: string | null,
    clientKey: string,
    responsibles: ReturnType<typeof person>[],
  ) => ({ id, clientKey, responsibles }) as EditorSnapshot["blocks"][number];

  it("toma la versión y los ids guardados, y guarda como nuevo lo que ya no está", () => {
    const copy = snapshot({
      blocks: [
        block("old-1", "kept", [person("a-old", "ana"), person("a-2", "beto")]),
        block("old-2", "removed", [person("a-3", "ana")]),
      ],
    });
    const current = snapshot({
      version: 4,
      revisionId: "33333333-3333-4333-8333-333333333333",
      blocks: [block("new-1", "kept", [person("a-new", "ana")])],
    });
    const result = rebaseSnapshot(copy, current);

    expect(result.version).toBe(4);
    expect(result.revisionId).toBe(current.revisionId);
    expect(result.blocks.map((b) => b.id)).toEqual(["new-1", null]);
    expect(
      result.blocks.map((b) => b.responsibles.map((r) => r.assignmentId)),
    ).toEqual([["a-new", null], [null]]);
  });
});
