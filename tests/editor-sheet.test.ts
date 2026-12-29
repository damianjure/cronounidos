import { beforeEach, describe, expect, it, vi } from "vitest";

// No DOM in this suite: a minimal hook runtime drives the real editor hooks.
const hooks = vi.hoisted(() => {
  const state = {
    slots: [] as unknown[],
    index: 0,
    effects: [] as (() => void)[],
    context: null as unknown,
  };
  const same = (a?: unknown[], b?: unknown[]) =>
    !!a &&
    !!b &&
    a.length === b.length &&
    a.every((v, i) => Object.is(v, b[i]));
  const slot = <T>(init: () => T): T => {
    const i = state.index++;
    if (!(i in state.slots)) state.slots[i] = init();
    return state.slots[i] as T;
  };
  const react = {
    useState<T>(initial: T | (() => T)) {
      const cell = slot(() => ({
        value: typeof initial === "function" ? (initial as () => T)() : initial,
      }));
      return [
        cell.value,
        (next: T | ((v: T) => T)) => {
          cell.value =
            typeof next === "function"
              ? (next as (v: T) => T)(cell.value)
              : next;
        },
      ] as const;
    },
    useRef<T>(initial: T) {
      return slot(() => ({ current: initial }));
    },
    useMemo<T>(build: () => T) {
      return build();
    },
    useCallback<T>(fn: T) {
      return fn;
    },
    useEffect(effect: () => void, deps?: unknown[]) {
      const cell = slot(() => ({ deps: undefined as unknown[] | undefined }));
      if (!same(cell.deps, deps)) state.effects.push(effect);
      cell.deps = deps;
    },
    useContext() {
      return state.context;
    },
    useId() {
      return slot(() => "id");
    },
  };
  return {
    react,
    state,
    /** One render of `component`, then its effects. */
    render<T>(component: () => T): T {
      state.index = 0;
      const result = component();
      state.effects.splice(0).forEach((effect) => effect());
      return result;
    },
  };
});
const sheetStack = vi.hoisted(() => ({
  unsaved: (() => false) as () => boolean,
  onDiscard: () => {},
  onClosed: () => {},
  asked: 0,
  answer: true,
  current: null as string | null,
}));

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...hooks.react,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("sonner", () => ({
  toast: { loading: vi.fn(), success: vi.fn(), dismiss: vi.fn() },
}));
const save = vi.hoisted(() => vi.fn());
vi.mock("@/app/(interno)/cronograma/actions", () => ({
  saveMeeting: save,
  readEditorSnapshot: vi.fn(),
  loadPublishNotified: vi.fn(),
}));
vi.mock("@/lib/agenda/model", () => ({ editorAgenda: () => [] }));
// The guarded stack as the real one behaves: ask only when something is unsaved.
vi.mock("@/components/ui/use-guarded-stack", () => ({
  useGuardedStack: (
    unsaved: () => boolean,
    options: { onDiscard: () => void; onClosed: () => void },
  ) => {
    Object.assign(sheetStack, { unsaved, ...options });
    const close = () => {
      sheetStack.current = null;
      sheetStack.onClosed();
    };
    return {
      current: sheetStack.current,
      push: (key: string) => (sheetStack.current = key),
      close,
      leave: async () => {
        if (!sheetStack.unsaved()) return close();
        sheetStack.asked++;
        if (!sheetStack.answer) return;
        sheetStack.onDiscard();
        close();
      },
      dialog: null,
    };
  },
}));

import { useEditorPersistence } from "../src/components/editor/use-editor-persistence";
import { useEditSheet } from "../src/components/editor/use-edit-sheet";
import type { EditorSnapshot } from "../src/lib/editor/model";

const block = {
  id: null,
  clientKey: "33333333-3333-4333-8333-333333333333",
  blockTypeId: null,
  teamId: null,
  personId: null,
  name: "Bienvenida",
  durationSeconds: 300,
  visibility: "internal",
  notes: "",
  fieldSchema: [],
  customFields: {},
  songIds: [],
  announcementIds: [],
  messageIds: [],
  resourceIds: [],
  requiredRoles: [],
  subactivities: [],
  responsibles: [],
  parts: [],
};
const other = {
  ...block,
  clientKey: "44444444-4444-4444-8444-444444444444",
  name: "Cierre",
};
const initial = {
  meetingId: "11111111-1111-4111-8111-111111111111",
  version: 1,
  revisionId: "22222222-2222-4222-8222-222222222222",
  publishedRevisionId: null,
  metadata: {
    title: "Reunión ficticia",
    date: "2027-01-10",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  },
  blocks: [block, other],
} as unknown as EditorSnapshot;

let snapshot: EditorSnapshot;
let pendingField: boolean;
const setSnapshot = (next: unknown) => {
  snapshot =
    typeof next === "function"
      ? (next as (s: EditorSnapshot) => EditorSnapshot)(snapshot)
      : (next as EditorSnapshot);
};
const view = () =>
  hooks.render(() => {
    const persistence = useEditorPersistence({
      initial,
      initialReview: null,
      snapshot,
      setSnapshot,
      demo: false,
    });
    const sheet = useEditSheet({
      snapshot,
      setSnapshot,
      catalog: {} as never,
      busy: persistence.busy,
      details: { push: vi.fn() } as never,
      selectBlock: vi.fn(),
      persist: persistence.persist,
      move: persistence.move,
      pendingField,
      dropRejected: persistence.dropRejected,
    });
    return { persistence, sheet };
  });
const rename = (name: string, index = 0) =>
  setSnapshot({
    ...snapshot,
    blocks: snapshot.blocks.map((b, i) => (i === index ? { ...b, name } : b)),
  });
const tick = () => new Promise((resolve) => setTimeout(resolve));
async function openSheet() {
  view().sheet.openEdit(block.clientKey);
  view();
}
async function guardar() {
  await view().sheet.saveEdit();
  view();
  await tick();
}
async function cancelar() {
  view().sheet.closeEdit();
  await tick();
}

beforeEach(() => {
  hooks.state.slots = [];
  snapshot = initial;
  pendingField = false;
  Object.assign(sheetStack, { asked: 0, answer: true, current: null });
  save.mockReset();
  save.mockImplementation((next: EditorSnapshot) =>
    Promise.resolve({ ok: true, snapshot: { ...next, version: 2 } }),
  );
});

describe("a custom field typed and not added", () => {
  it("makes «Cancelar» ask, even with nothing else changed", async () => {
    await openSheet();
    pendingField = true;
    sheetStack.answer = false;
    await cancelar();
    expect(sheetStack.asked).toBe(1);
    expect(sheetStack.current).not.toBeNull();
  });
  it("makes «Guardar actividad» save and then ask before closing", async () => {
    await openSheet();
    rename("Alabanza");
    pendingField = true;
    sheetStack.answer = false;
    await guardar();
    expect(save).toHaveBeenCalledOnce();
    expect(sheetStack.asked).toBe(1);
    expect(sheetStack.current).not.toBeNull();
    // What was saved stays: discarding the typed field later keeps it.
    sheetStack.answer = true;
    await cancelar();
    expect(snapshot.blocks[0].name).toBe("Alabanza");
    expect(snapshot.version).toBe(2);
  });
  it("keeps closing without a question when nothing was typed", async () => {
    await openSheet();
    await cancelar();
    await openSheet();
    rename("Alabanza");
    await guardar();
    expect(sheetStack.asked).toBe(0);
    expect(sheetStack.current).toBeNull();
  });
});

describe("the notice of a rejected name", () => {
  const failure = () => {
    const { saveFailed, error } = view().persistence;
    return { saveFailed, error };
  };
  const clean = { saveFailed: false, error: "" };
  const rejected = { saveFailed: true, error: "Poné un nombre." };

  it("goes away when the change is discarded", async () => {
    await openSheet();
    rename("");
    await guardar();
    expect(failure()).toEqual(rejected);
    await cancelar();
    expect(snapshot).toEqual(initial);
    expect(failure()).toEqual(clean);
  });
  it("goes away when the name is typed back and the sheet closed", async () => {
    await openSheet();
    rename("");
    await guardar();
    rename("Bienvenida");
    await cancelar();
    expect(failure()).toEqual(clean);
  });
  it("stays if the person keeps editing", async () => {
    await openSheet();
    rename("");
    await guardar();
    sheetStack.answer = false;
    await cancelar();
    expect(failure()).toEqual(rejected);
  });
  it("gives back a real failed save that was pending before", async () => {
    save.mockResolvedValue({ ok: false, message: "Falla real." });
    rename("Alabanza");
    await view().persistence.persist(snapshot, snapshot);
    const real = failure();
    expect(real.saveFailed).toBe(true);
    await openSheet();
    rename("");
    await guardar();
    await cancelar();
    expect(failure()).toEqual(real);
  });
  it("never removes a failed save that reached the server", async () => {
    save.mockResolvedValue({ ok: false, message: "Falla real." });
    await openSheet();
    rename("Alabanza");
    await guardar();
    const real = failure();
    expect(real.saveFailed).toBe(true);
    await cancelar();
    expect(failure()).toEqual(real);
  });
  it("stays when another activity is still without a name", async () => {
    rename("", 1);
    await view().persistence.persist(snapshot, snapshot);
    expect(failure()).toEqual(rejected);
    await openSheet();
    rename("");
    await guardar();
    await cancelar();
    expect(snapshot.blocks[1].name).toBe("");
    expect(failure()).toEqual(rejected);
  });
  it("stays when another activity was broken and never saved", async () => {
    rename("", 1);
    await openSheet();
    rename("");
    await guardar();
    await cancelar();
    expect(failure()).toEqual(rejected);
  });
});
