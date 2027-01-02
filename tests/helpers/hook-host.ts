// There is no DOM test environment: this runs a component (or a hook) by hand.
// It keeps hook state between renders, runs effects with their cleanups and
// opens the element tree, so a test can read the screen and press things.
//
// Use it with `vi.mock("react", ...)` spreading `hostHooks`. Child components
// that keep their own state must be replaced by `stub()`; the others are called
// as plain functions, so moving markup into one does not change what is read.
// Nothing here may import "react": the mock of "react" loads this file, and
// that cycle leaves the component under test with the real hooks.
import { vi } from "vitest";

const FRAGMENT = Symbol.for("react.fragment");
type Element = {
  type: unknown;
  key: string | null;
  props: object;
};
const isElement = (value: unknown): value is Element =>
  typeof value === "object" &&
  value !== null &&
  "$$typeof" in value &&
  "props" in value;

type Effect = {
  deps: unknown[] | undefined;
  run: () => unknown;
  cleanup?: () => void;
};
type Frame = {
  slots: unknown[];
  cursor: number;
  due: Effect[];
  dirty: boolean;
  closed: boolean;
};

let frame: Frame | null = null;

function current() {
  if (!frame)
    throw new Error(
      "A hook ran outside the host: stub() the component that uses it.",
    );
  return frame;
}
const same = (a: unknown[] | undefined, b: unknown[] | undefined) =>
  !!a && !!b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));

function slot<T>(create: () => T): T {
  const owner = current();
  const index = owner.cursor++;
  if (index >= owner.slots.length) owner.slots.push(create());
  return owner.slots[index] as T;
}

export const hostHooks = {
  useState(initial: unknown) {
    const owner = current();
    const state = slot(() => {
      const box = {
        value:
          typeof initial === "function"
            ? (initial as () => unknown)()
            : initial,
        set(next: unknown) {
          const value =
            typeof next === "function"
              ? (next as (v: unknown) => unknown)(box.value)
              : next;
          if (Object.is(value, box.value)) return;
          box.value = value;
          owner.dirty = true;
        },
      };
      return box;
    });
    return [state.value, state.set];
  },
  // No provider here: what the context was created with.
  useContext(context: { _currentValue: unknown }) {
    return context._currentValue;
  },
  useRef(initial: unknown) {
    return slot(() => ({ current: initial }));
  },
  useCallback(fn: unknown, deps: unknown[]) {
    const memo = slot(() => ({ fn, deps }));
    if (!same(memo.deps, deps)) Object.assign(memo, { fn, deps });
    return memo.fn;
  },
  useMemo(create: () => unknown, deps: unknown[]) {
    const memo = slot(() => ({ value: create(), deps }));
    if (!same(memo.deps, deps)) Object.assign(memo, { value: create(), deps });
    return memo.value;
  },
  // Ends at once, unless what it runs is a promise: then, when it settles.
  useTransition() {
    const [pending, set] = hostHooks.useState(false) as [
      boolean,
      (next: boolean) => void,
    ];
    const start = (run: () => unknown) => {
      const result = run();
      if (!(result instanceof Promise)) return;
      set(true);
      void result.finally(() => set(false));
    };
    return [pending, start];
  },
  useEffect(run: () => unknown, deps?: unknown[]) {
    const owner = current();
    let first = false;
    const effect = slot<Effect>(() => {
      first = true;
      return { deps, run };
    });
    if (!first && same(effect.deps, deps)) return;
    Object.assign(effect, { deps, run });
    owner.due.push(effect);
  },
};

export function mount<T>(component: () => T) {
  const own: Frame = {
    slots: [],
    cursor: 0,
    due: [],
    dirty: false,
    closed: false,
  };
  let output!: T;
  function render() {
    own.dirty = false;
    own.cursor = 0;
    own.due = [];
    frame = own;
    try {
      output = component();
    } finally {
      frame = null;
    }
    // Like React: every stale cleanup first, then the new effects in order.
    for (const effect of own.due) effect.cleanup?.();
    for (const effect of own.due) {
      const cleanup = effect.run();
      effect.cleanup =
        typeof cleanup === "function" ? (cleanup as () => void) : undefined;
    }
  }
  function flush() {
    for (let rounds = 0; own.dirty && !own.closed; rounds++) {
      if (rounds > 50) throw new Error("Render loop");
      render();
    }
  }
  render();
  flush();
  return {
    get output() {
      flush();
      return output;
    },
    rerender() {
      own.dirty = true;
      flush();
    },
    /** Lets resolved promises and due timers run. Needs fake timers. */
    async settle() {
      await vi.advanceTimersByTimeAsync(0);
      flush();
    },
    async advance(ms: number) {
      for (let left = ms; left > 0; left -= 250) {
        await vi.advanceTimersByTimeAsync(Math.min(250, left));
        flush();
      }
    },
    unmount() {
      own.closed = true;
      for (const item of own.slots as Effect[]) item?.cleanup?.();
    },
  };
}

/** A child that is not opened: its name and props stay readable. */
export function stub(name: string) {
  return Object.assign(() => null, { stubName: name });
}

export type Node = {
  type: string;
  key: string | null;
  props: Record<string, unknown>;
  children: (Node | string)[];
};

export function open(element: unknown): (Node | string)[] {
  if (element === null || element === undefined) return [];
  if (typeof element === "boolean") return [];
  if (typeof element === "string" || typeof element === "number")
    return [String(element)];
  if (Array.isArray(element)) return element.flatMap(open);
  if (!isElement(element)) return [];
  const { children, ...props } = element.props as Record<string, unknown>;
  const type = element.type as unknown;
  if (type === FRAGMENT) return open(children);
  const node = (name: string): Node[] => [
    { type: name, key: element.key, props, children: open(children) },
  ];
  if (typeof type === "string") return node(type);
  if (typeof type === "function") {
    const component = type as {
      stubName?: string;
      (p: unknown): unknown;
    };
    return component.stubName
      ? node(component.stubName)
      : open(component(element.props));
  }
  const object = type as { displayName?: string; render?: { name?: string } };
  return node(object.displayName ?? object.render?.name ?? "element");
}

export function findAll(
  tree: (Node | string)[],
  match: (node: Node) => boolean,
): Node[] {
  return tree.flatMap((node) =>
    typeof node === "string"
      ? []
      : [...(match(node) ? [node] : []), ...findAll(node.children, match)],
  );
}

export function textOf(node: Node | string | (Node | string)[]): string {
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(textOf).join("");
  return textOf(node.children);
}
