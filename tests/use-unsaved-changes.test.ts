import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// No hay DOM en este repo: un runtime mínimo de hooks (useState / useRef /
// useCallback / useId / useEffect) alcanza para correr el hook con el
// `useConfirm` real, y el diálogo devuelto se inspecciona como árbol de
// elementos (sin renderizar Radix, que necesita DOM).
const rt = vi.hoisted(() => {
  type Effect = { deps: unknown[] | undefined; cleanup?: unknown };
  type Pending = { index: number; cb: () => unknown };
  return {
    slots: [] as unknown[],
    effects: [] as Effect[],
    index: 0,
    effectIndex: 0,
    pending: [] as Pending[],
    render: () => {},
    pushes: [] as string[],
    router: { push: (href: string) => rt.pushes.push(href) },
  };
});

const sameDeps = (a: unknown[], b: unknown[]) =>
  a.length === b.length && a.every((dep, at) => Object.is(dep, b[at]));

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
    if (!kept || !sameDeps(kept.deps, deps)) rt.slots[i] = { fn, deps };
    return (rt.slots[i] as { fn: unknown }).fn;
  },
  useId: () => {
    const i = rt.index++;
    if (!(i in rt.slots)) rt.slots[i] = `crono-test-${i}`;
    return rt.slots[i];
  },
  useEffect: (cb: () => unknown, deps?: unknown[]) => {
    const i = rt.effectIndex++;
    const previous = rt.effects[i];
    const changed =
      !previous ||
      !deps ||
      !previous.deps ||
      deps.some((dep, at) => !Object.is(dep, previous.deps?.[at]));
    if (!changed) return;
    rt.effects[i] = { deps, cleanup: previous?.cleanup };
    rt.pending.push({ index: i, cb });
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => rt.router,
}));

import { useUnsavedChanges } from "@/components/editor/use-unsaved-changes";

const HERE = "https://crono.test/demo/editor";
const OTHER = "https://crono.test/reuniones/1";

type Listener = (event: unknown) => unknown;

class FakeAnchor {
  download = "";
  target = "";
  constructor(readonly href: string) {}
  with(fields: { download?: string; target?: string }) {
    const anchor = new FakeAnchor(this.href);
    anchor.download = fields.download ?? "";
    anchor.target = fields.target ?? "";
    return anchor;
  }
}
class FakeElement {
  constructor(private readonly link: unknown) {}
  closest() {
    return this.link;
  }
}
class FakeTarget {}

let listeners: {
  click: Listener[];
  beforeunload: Listener[];
  popstate: Listener[];
};
// A small history stack: pushes are immediate, traversals land only on `land()`
// (the browser dispatches popstate later), and going past either end does
// nothing, like a tab opened straight on the screen.
let entries: unknown[];
let at: number;
let queued: number[];
// Where each traversal headed, and whether the screen before is another
// document still loading (no popstate reaches this page).
let targets: number[];
let slowPrevious: boolean;
let overlay: boolean;
let back = false;
let dialog: unknown;
let unsaved = true;

const registry = (type: string) => {
  if (type === "click") return listeners.click;
  if (type === "beforeunload") return listeners.beforeunload;
  if (type === "popstate") return listeners.popstate;
  return null;
};

function flushEffects() {
  for (const { index, cb } of rt.pending.splice(0)) {
    const previous = rt.effects[index]?.cleanup;
    if (typeof previous === "function") previous();
    const effect = rt.effects[index];
    if (effect) effect.cleanup = cb();
  }
}

function render() {
  rt.index = 0;
  rt.effectIndex = 0;
  // eslint-disable-next-line react-hooks/rules-of-hooks
  dialog = useUnsavedChanges(unsaved, {}, back ? { back: unsaved } : {});
  flushEffects();
}

function start(withChanges: boolean) {
  unsaved = withChanges;
  rt.slots = [];
  rt.effects = [];
  rt.pending = [];
  rt.pushes = [];
  rt.render = render;
  render();
}

type Props = Record<string, unknown>;

function findProps(
  node: unknown,
  match: (props: Props) => boolean,
): Props | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const hit = findProps(child, match);
      if (hit) return hit;
    }
    return null;
  }
  if (!node || typeof node !== "object") return null;
  const props = (node as { props?: Props }).props;
  if (!props) return null;
  if (match(props)) return props;
  return findProps(props.children, match);
}

function texts(node: unknown, found: string[] = []): string[] {
  if (Array.isArray(node)) {
    for (const child of node) texts(child, found);
    return found;
  }
  if (typeof node === "string") {
    found.push(node);
    return found;
  }
  if (!node || typeof node !== "object") return found;
  const props = (node as { props?: Props }).props;
  if (props) texts(props.children, found);
  return found;
}

const root = () => {
  const props = findProps(
    dialog,
    (props) =>
      typeof props.open === "boolean" &&
      typeof props.onOpenChange === "function",
  );
  if (!props) throw new Error("el hook no devolvió el diálogo de confirmación");
  return props;
};
const confirmButton = () => {
  const props = findProps(
    dialog,
    (props) =>
      props.children === "Cerrar sin guardar" &&
      typeof props.onClick === "function",
  );
  if (!props)
    throw new Error("el diálogo no tiene el botón «Cerrar sin guardar»");
  return props;
};

function clickOn(anchor: FakeAnchor | null, extra: Props = {}) {
  const event = {
    defaultPrevented: false,
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    preventDefault() {
      event.defaultPrevented = true;
    },
    stopPropagation: vi.fn(),
    target: anchor ? new FakeElement(anchor) : new FakeTarget(),
    ...extra,
  };
  return event;
}

const pressClick = (event: ReturnType<typeof clickOn>) => {
  expect(listeners.click).toHaveLength(1);
  return listeners.click[0](event) as Promise<void>;
};

const settleMicrotasks = async () => {
  for (let turn = 0; turn < 5; turn++) await Promise.resolve();
};

beforeEach(() => {
  listeners = { click: [], beforeunload: [], popstate: [] };
  entries = ["previous", { __NA: true }];
  at = 1;
  queued = [];
  targets = [];
  slowPrevious = false;
  overlay = false;
  back = false;
  dialog = null;
  vi.useFakeTimers();
  vi.stubGlobal("Element", FakeElement);
  vi.stubGlobal("HTMLElement", FakeTarget);
  vi.stubGlobal("HTMLAnchorElement", FakeAnchor);
  vi.stubGlobal("location", {
    href: HERE,
    origin: "https://crono.test",
    pathname: "/demo/editor",
    search: "",
  });
  vi.stubGlobal("document", {
    activeElement: null,
    querySelector: () => (overlay ? {} : null),
    addEventListener: (type: string, handler: Listener) => {
      registry(type)?.push(handler);
    },
    removeEventListener: (type: string, handler: Listener) => {
      const all = registry(type);
      const at = all ? all.indexOf(handler) : -1;
      if (at !== -1) all?.splice(at, 1);
    },
  });
  vi.stubGlobal("window", {
    addEventListener: (type: string, handler: Listener) => {
      registry(type)?.push(handler);
    },
    removeEventListener: (type: string, handler: Listener) => {
      const all = registry(type);
      const at = all ? all.indexOf(handler) : -1;
      if (at !== -1) all?.splice(at, 1);
    },
    setTimeout: (cb: () => void, ms: number) => globalThis.setTimeout(cb, ms),
    clearTimeout: (id: number) => globalThis.clearTimeout(id),
    history: {
      get state() {
        return entries[at];
      },
      pushState: (state: unknown) => {
        entries = [...entries.slice(0, at + 1), state];
        at++;
      },
      replaceState: (state: unknown) => {
        entries[at] = state;
      },
      back: () => queued.push(-1),
      go: (delta: number) => queued.push(delta),
    },
    confirm: () => {
      throw new Error("no debe abrirse el confirm nativo del navegador");
    },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("aviso al salir con cambios sin guardar", () => {
  it("cancela el clic y muestra el diálogo propio al tocar un enlace interno", async () => {
    start(true);
    expect(root().open).toBe(false);
    const event = clickOn(new FakeAnchor(`${OTHER}?d=2#paso`));
    void pressClick(event);

    expect(event.defaultPrevented).toBe(true);
    expect(event.stopPropagation).toHaveBeenCalled();
    expect(root().open).toBe(true);
    const shown = texts(dialog);
    expect(shown).toContain("¿Cerrar sin guardar?");
    expect(shown).toContain("Hay cambios sin guardar o un guardado en curso.");
    expect(shown).toContain("Cerrar sin guardar");
    expect(shown).toContain("Seguir editando");
    expect(rt.pushes).toEqual([]);
  });

  it("«Cerrar sin guardar» navega al enlace que se tocó", async () => {
    start(true);
    const event = clickOn(new FakeAnchor(`${OTHER}?d=2#paso`));
    const pressed = pressClick(event);
    expect(event.defaultPrevented).toBe(true);

    const button = confirmButton();
    const pressedAction = (button.onClick as (event: Props) => unknown)({
      preventDefault: () => {},
    });
    // El retiro de la entrada del diálogo resuelve con el corte de 500 ms.
    await vi.advanceTimersByTimeAsync(600);
    await pressedAction;
    await pressed;

    expect(rt.pushes).toEqual(["/reuniones/1?d=2#paso"]);
  });

  it("«Cerrar sin guardar» con la app bajo /crono no repite el prefijo: el router ya lo agrega", async () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/crono");
    start(true);
    const pressed = pressClick(
      clickOn(new FakeAnchor("https://crono.test/crono/inicio?d=2#paso")),
    );
    const action = (confirmButton().onClick as (event: Props) => unknown)({
      preventDefault: () => {},
    });
    await vi.advanceTimersByTimeAsync(600);
    await action;
    await pressed;
    vi.unstubAllEnvs();

    expect(rt.pushes).toEqual(["/inicio?d=2#paso"]);
  });

  it("«Cerrar sin guardar» en un enlace de otro dominio navega a su URL completa, no a una ruta de este sitio", async () => {
    const assigned: string[] = [];
    vi.stubGlobal("location", {
      href: HERE,
      origin: "https://crono.test",
      pathname: "/demo/editor",
      search: "",
      assign: (url: string) => assigned.push(url),
    });
    start(true);
    const event = clickOn(new FakeAnchor("https://wa.me/549111?text=hola"));
    const pressed = pressClick(event);
    expect(event.defaultPrevented).toBe(true);

    const button = confirmButton();
    const pressedAction = (button.onClick as (event: Props) => unknown)({
      preventDefault: () => {},
    });
    await vi.advanceTimersByTimeAsync(600);
    await pressedAction;
    await pressed;

    expect(assigned).toEqual(["https://wa.me/549111?text=hola"]);
    expect(rt.pushes).toEqual([]);
  });

  it("«Seguir editando» no navega", async () => {
    start(true);
    const pressed = pressClick(clickOn(new FakeAnchor(OTHER)));
    expect(root().open).toBe(true);

    (root().onOpenChange as (open: boolean) => void)(false);
    await settleMicrotasks();
    await pressed;

    expect(rt.pushes).toEqual([]);
    expect(root().open).toBe(false);
  });

  it("misma ruta, descarga o target nuevo no abren el diálogo", async () => {
    start(true);
    for (const anchor of [
      new FakeAnchor(HERE),
      new FakeAnchor(`${HERE}#notas`),
      new FakeAnchor(OTHER).with({ download: "agenda.pdf" }),
      new FakeAnchor(OTHER).with({ target: "_blank" }),
    ]) {
      const event = clickOn(anchor);
      await pressClick(event);
      expect(event.defaultPrevented).toBe(false);
      expect(root().open).toBe(false);
    }
    const modified = clickOn(new FakeAnchor(OTHER), { metaKey: true });
    await pressClick(modified);
    expect(modified.defaultPrevented).toBe(false);
    expect(rt.pushes).toEqual([]);
  });

  it("sin cambios no interfiere con los clics", () => {
    start(false);
    expect(listeners.click).toEqual([]);
    expect(root().open).toBe(false);
    const event = clickOn(new FakeAnchor(OTHER));
    expect(event.defaultPrevented).toBe(false);
    expect(rt.pushes).toEqual([]);
  });

  it("mantiene el beforeunload nativo mientras hay cambios", () => {
    start(true);
    expect(listeners.beforeunload).toHaveLength(1);
    const event = {
      defaultPrevented: false,
      returnValue: "",
      preventDefault() {
        event.defaultPrevented = true;
      },
    };
    listeners.beforeunload[0](event);
    expect(event.defaultPrevented).toBe(true);
    expect(event.returnValue).toBe("");
  });
});

/** Delivers the queued traversals the way a browser does, one popstate each. */
async function land() {
  while (queued.length) {
    const to = at + queued.shift()!;
    if (to < 0 || to >= entries.length) continue;
    targets.push(to);
    if (slowPrevious && to === 0) continue;
    at = to;
    for (const listener of [...listeners.popstate]) listener({});
    await vi.advanceTimersByTimeAsync(0);
  }
}
/** The phone or browser Back button. */
async function pressBack() {
  queued.push(-1);
  await land();
}
async function startEditor(withChanges: boolean) {
  back = true;
  start(withChanges);
  await vi.advanceTimersByTimeAsync(0);
}
async function edit(withChanges: boolean) {
  unsaved = withChanges;
  render();
  await vi.advanceTimersByTimeAsync(0);
  await land();
}
/** Where the person is: the screen before, or this one. */
const onPreviousScreen = () => entries[at] === "previous";
async function leave() {
  const action = (confirmButton().onClick as (event: Props) => unknown)({
    preventDefault: () => {},
  });
  await land();
  await vi.advanceTimersByTimeAsync(600);
  await land();
  await action;
  await vi.advanceTimersByTimeAsync(600);
  await land();
}
async function keepEditing() {
  (root().onOpenChange as (open: boolean) => void)(false);
  await vi.advanceTimersByTimeAsync(0);
  await land();
}

describe("atrás con cambios sin guardar", () => {
  it("muestra la misma pregunta que los enlaces y no sale", async () => {
    await startEditor(false);
    await edit(true);
    await pressBack();

    expect(root().open).toBe(true);
    const shown = texts(dialog);
    expect(shown).toContain("¿Cerrar sin guardar?");
    expect(shown).toContain("Seguir editando");
    expect(onPreviousScreen()).toBe(false);
  });

  it("«Seguir editando» se queda, y el siguiente atrás vuelve a preguntar", async () => {
    await startEditor(true);
    await pressBack();
    await keepEditing();

    expect(root().open).toBe(false);
    expect(onPreviousScreen()).toBe(false);
    await pressBack();
    expect(root().open).toBe(true);
  });

  it("«Cerrar sin guardar» vuelve a la pantalla anterior", async () => {
    await startEditor(true);
    await pressBack();
    await leave();

    expect(onPreviousScreen()).toBe(true);
  });

  it("después de guardar alcanza con un atrás y no pregunta", async () => {
    await startEditor(false);
    await edit(true);
    await edit(false);
    await pressBack();

    expect(root().open).toBe(false);
    expect(onPreviousScreen()).toBe(true);
  });

  it("guardar y volver a editar no acumula entradas", async () => {
    await startEditor(false);
    for (let turn = 0; turn < 3; turn++) {
      await edit(true);
      await edit(false);
    }
    await edit(true);
    await pressBack();
    await leave();

    expect(onPreviousScreen()).toBe(true);
  });

  it("cerrar una hoja con atrás no pregunta", async () => {
    await startEditor(false);
    // A sheet of the editor owns one entry; typing inside it makes changes.
    window.history.pushState(
      { ...window.history.state, cronoDetail: { depth: 1 } },
      "",
    );
    overlay = true;
    await edit(true);
    overlay = false;
    await pressBack();

    expect(root().open).toBe(false);
    expect(onPreviousScreen()).toBe(false);
    // With the sheet closed, Back asks.
    await pressBack();
    expect(root().open).toBe(true);
  });

  it("no le importa que Next reescriba la entrada al guardar", async () => {
    await startEditor(true);
    window.history.replaceState({ __NA: true }, "");
    await edit(false);
    await pressBack();

    expect(root().open).toBe(false);
    expect(onPreviousScreen()).toBe(true);
  });

  it("salir por un enlace no deja una entrada de más", async () => {
    await startEditor(true);
    const pressed = pressClick(clickOn(new FakeAnchor(OTHER)));
    // The dialog is still on screen when the answer arrives.
    overlay = true;
    await leave();
    await pressed;

    expect(rt.pushes).toEqual(["/reuniones/1"]);
    // Back on the entry the editor was opened on: nothing piled above it.
    expect(at).toBe(1);
  });

  it("si el enlace no llega a navegar, atrás vuelve a preguntar", async () => {
    await startEditor(true);
    const pressed = pressClick(clickOn(new FakeAnchor(OTHER)));
    await leave();
    await pressed;
    // The screen is still here: the navigation never happened.
    await vi.advanceTimersByTimeAsync(3000);
    await land();
    await pressBack();

    expect(root().open).toBe(true);
  });

  it("si la pantalla anterior tarda, no se lanza otro salto que compita", async () => {
    await startEditor(true);
    await pressBack();
    slowPrevious = true;
    await leave();

    // The last traversal is the one that leaves; nothing overrides it.
    expect(targets.at(-1)).toBe(0);
  });

  it("sin pantalla anterior, después de «Cerrar sin guardar» el aviso sigue armado", async () => {
    entries = [{ __NA: true }];
    at = 0;
    await startEditor(true);
    await pressBack();
    await leave();
    await vi.advanceTimersByTimeAsync(3000);
    await land();
    await pressBack();

    expect(root().open).toBe(true);
  });

  it("sin pedirlo, las otras pantallas no tocan el historial", async () => {
    start(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(entries).toHaveLength(2);
  });
});
