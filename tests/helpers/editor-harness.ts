// No DOM in this repo: a small renderer that runs MeetingEditor with a stand-in
// hook runtime, so its behaviour can be driven from the props of what it renders.
// Components of the editor that hold no logic of their own for these tests stay
// as «leaves»: they are not run, only their props are read and called.
//
// Each test file wires the mocks with the factories exported here (vi.mock has
// to live in the test file).
import { vi } from "vitest";

type Effect = { deps: unknown[] | undefined; cleanup?: unknown };
type Instance = {
  slots: unknown[];
  effects: Effect[];
  hook: number;
  effect: number;
};
type Pending = { effect: Effect; run: () => unknown };

export type Node = {
  type: string;
  component: unknown;
  key: unknown;
  props: Record<string, unknown>;
  children: Child[];
};
export type Child = Node | string;

type ElementLike = {
  $$typeof: symbol;
  type: unknown;
  key: unknown;
  props: Record<string, unknown>;
};

let instances = new Map<string, Instance>();
let current: Instance;
let pending: Pending[] = [];
let scheduled = false;
let rerender = () => {};

const sameDeps = (a?: unknown[], b?: unknown[]) =>
  !!a &&
  !!b &&
  a.length === b.length &&
  a.every((dep, at) => Object.is(dep, b[at]));

function schedule() {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => {
    scheduled = false;
    rerender();
  });
}

function slot<T>(create: () => T): T {
  const at = current.hook++;
  if (!(at in current.slots)) current.slots[at] = create();
  return current.slots[at] as T;
}

export const reactHooks = {
  useState(initial: unknown) {
    const state = slot(() => {
      const held = {
        value:
          typeof initial === "function"
            ? (initial as () => unknown)()
            : initial,
        set(next: unknown) {
          const value =
            typeof next === "function"
              ? (next as (v: unknown) => unknown)(held.value)
              : next;
          if (Object.is(value, held.value)) return;
          held.value = value;
          schedule();
        },
      };
      return held;
    });
    return [state.value, state.set];
  },
  useRef(initial: unknown) {
    return slot(() => ({ current: initial }));
  },
  useId() {
    const at = current.hook;
    return slot(() => `id-${at}`);
  },
  useMemo(create: () => unknown, deps: unknown[]) {
    const kept = slot(() => ({ value: create(), deps }));
    if (!sameDeps(kept.deps, deps)) {
      kept.value = create();
      kept.deps = deps;
    }
    return kept.value;
  },
  useCallback(fn: unknown, deps: unknown[]) {
    return reactHooks.useMemo(() => fn, deps);
  },
  /** Providers are not followed here: a context gives its default value. */
  useContext(context: { _currentValue: unknown }) {
    return context._currentValue;
  },
  useTransition() {
    return [false, (run: () => unknown) => void run()];
  },
  useEffect(run: () => unknown, deps?: unknown[]) {
    const at = current.effect++;
    const previous = current.effects[at];
    if (previous && sameDeps(previous.deps, deps)) return;
    const effect = previous ?? { deps };
    effect.deps = deps;
    current.effects[at] = effect;
    pending.push({ effect, run });
  },
};

export const env = {
  mobile: false,
  push: vi.fn<(href: string) => void>(),
  refresh: vi.fn<() => void>(),
  confirm: vi.fn<(options: unknown) => Promise<boolean>>(),
  askReason: vi.fn(),
  toast: Object.assign(vi.fn(), {
    loading: vi.fn(),
    success: vi.fn(),
    dismiss: vi.fn(),
  }),
  actions: {
    saveMeeting: vi.fn(),
    readEditorSnapshot: vi.fn(),
    loadPublishNotified: vi.fn(),
    loadPublishPreview: vi.fn(),
    loadPublishedBlocks: vi.fn(),
    duplicateMeeting: vi.fn(),
    quickCreatePerson: vi.fn(),
    createBlockLink: vi.fn(),
  },
  catalogActions: { saveTemplate: vi.fn() },
  contentActions: { saveCatalogItem: vi.fn() },
  unsaved: vi.fn(),
  backup: {
    args: undefined as Record<string, unknown> | undefined,
    offered: null as unknown,
    stale: false,
    restore: vi.fn(),
    discard: vi.fn(),
  },
  /** The «Editar actividad» stack: what is open and its Back guard. */
  editGuard: undefined as (() => boolean) | undefined,
  sensors: [] as unknown[],
};

export const mocks = {
  link: () => ({
    default: function Link() {
      return null;
    },
  }),
  navigation: () => ({
    useRouter: () => ({ push: env.push, refresh: env.refresh }),
  }),
  sonner: () => ({ toast: env.toast }),
  mobileLayout: () => ({ useMobileLayout: () => env.mobile }),
  worship: () => ({ useWorshipView: () => null }),
  actions: () => ({
    ...env.actions,
    // One action with both parts: each test still answers them apart.
    loadPublishCheck: async (id: string) => {
      const [preview, published] = await Promise.all([
        env.actions.loadPublishPreview(id),
        env.actions.loadPublishedBlocks(id),
      ]);
      return { preview, published };
    },
  }),
  catalogActions: () => env.catalogActions,
  contentActions: () => env.contentActions,
  confirmDialog: async () => {
    const { createElement } = await import("react");
    return {
      useConfirm: () => [createElement("confirm-dialog"), env.confirm],
    };
  },
  reasonDialog: async () => {
    const { createElement } = await import("react");
    return {
      useReasonPrompt: () => [createElement("reason-dialog"), env.askReason],
    };
  },
  unsavedChanges: async () => {
    const { createElement } = await import("react");
    return {
      useUnsavedChanges: (...args: unknown[]) => {
        env.unsaved(...args);
        return createElement("leave-dialog");
      },
    };
  },
  editorBackup: () => ({
    useEditorBackup: (args: Record<string, unknown>) => {
      env.backup.args = args;
      return {
        offered: env.backup.offered,
        stale: env.backup.stale,
        restore: env.backup.restore,
        discard: env.backup.discard,
      };
    },
  }),
  detailStack: async (original: () => Promise<object>) => ({
    ...(await original()),
    useDetailStack: (beforeBack?: () => boolean) => {
      const [frame, setFrame] = reactHooks.useState(null) as [
        unknown,
        (next: unknown) => void,
      ];
      if (beforeBack) env.editGuard = beforeBack;
      return {
        current: frame,
        root: frame,
        depth: frame === null ? 0 : 1,
        push: (next: unknown) => setFrame(next),
        openRoot: (next: unknown) => setFrame(next),
        back: () => setFrame(null),
        close: (after?: () => void) => {
          setFrame(null);
          after?.();
        },
      };
    },
  }),
  dndCore: () => ({
    DndContext: function DndContext() {
      return null;
    },
    MouseSensor: "MouseSensor",
    TouchSensor: "TouchSensor",
    closestCenter: "closestCenter",
    useSensor: (sensor: unknown, options: unknown) => ({ sensor, options }),
    useSensors: (...sensors: unknown[]) => (env.sensors = sensors),
  }),
};

export function resetEnv() {
  vi.clearAllMocks();
  env.mobile = false;
  env.backup.args = undefined;
  env.backup.offered = null;
  env.backup.stale = false;
  env.editGuard = undefined;
  env.sensors = [];
  env.refresh.mockReset();
  env.confirm.mockResolvedValue(true);
  env.actions.loadPublishNotified.mockResolvedValue(null);
}

const isElement = (value: unknown): value is ElementLike =>
  typeof value === "object" && value !== null && "$$typeof" in value;
const holdsElements = (value: unknown): boolean =>
  isElement(value) || (Array.isArray(value) && value.some(holdsElements));

/** A prop that held elements, already rendered into nodes. */
const isRendered = (value: unknown): value is Child[] =>
  Array.isArray(value) &&
  value.some(
    (item) => typeof item === "object" && item !== null && "children" in item,
  );

export function componentName(type: unknown): string {
  if (typeof type === "string") return type;
  const named = type as {
    displayName?: string;
    name?: string;
    render?: { displayName?: string; name?: string };
  };
  return (
    named.displayName ??
    (named.name || named.render?.displayName || named.render?.name) ??
    "anonymous"
  );
}

/** Components left unexecuted; everything else (function) is run. */
export const LEAVES = [
  "AddSheet",
  "AgendaDetails",
  "BlockPicker",
  "Button",
  "DetailPanel",
  "DndContext",
  "DuplicateSheet",
  "EditorDetail",
  "EmptyState",
  "KeepForm",
  "Link",
  "MeetingStatePill",
  "OverflowMenu",
  "PublishedNext",
  "QuickAdd",
  "ReviewPanel",
  "SheetDialog",
  "SortableBlock",
  "SortableContext",
  "SubmitButton",
  "RequiredLabel",
  "RequiredLegend",
  "MoveIcon",
  "MenuIcon",
];

export async function mount(element: unknown) {
  instances = new Map();
  pending = [];
  scheduled = false;
  let tree: Child[] = [];
  const seen = new Set<string>();

  function visit(value: unknown, path: string): Child[] {
    if (value === null || value === undefined || typeof value === "boolean")
      return [];
    if (typeof value === "string" || typeof value === "number")
      return [String(value)];
    if (Array.isArray(value))
      return value.flatMap((item, index) =>
        visit(
          item,
          `${path}.${isElement(item) && item.key !== null ? `$${String(item.key)}` : index}`,
        ),
      );
    if (!isElement(value)) return [];
    const { type, key, props } = value;
    if (typeof type === "symbol") return visit(props.children, path);
    const name = componentName(type);
    if (typeof type === "function" && !LEAVES.includes(name)) {
      const id = `${path}/${name}`;
      seen.add(id);
      const instance = instances.get(id) ?? {
        slots: [],
        effects: [],
        hook: 0,
        effect: 0,
      };
      instances.set(id, instance);
      current = instance;
      instance.hook = 0;
      instance.effect = 0;
      return visit((type as (p: unknown) => unknown)(props), id);
    }
    const kept: Record<string, unknown> = {};
    for (const [prop, held] of Object.entries(props)) {
      if (prop === "children") continue;
      kept[prop] = holdsElements(held)
        ? visit(held, `${path}/${name}@${prop}`)
        : held;
    }
    return [
      {
        type: name,
        component: type,
        key,
        props: kept,
        children: visit(props.children, `${path}/${name}`),
      },
    ];
  }

  function render() {
    seen.clear();
    tree = visit(element, "root");
    for (const [id, instance] of instances)
      if (!seen.has(id)) {
        for (const effect of instance.effects)
          if (typeof effect?.cleanup === "function") effect.cleanup();
        instances.delete(id);
      }
    const effects = pending.splice(0);
    for (const { effect } of effects)
      if (typeof effect.cleanup === "function") effect.cleanup();
    for (const { effect, run } of effects) effect.cleanup = run();
  }

  /** Lets promises resolve and the renders they ask for happen. */
  async function settle() {
    for (let turn = 0; turn < 40; turn++) await Promise.resolve();
  }

  rerender = render;
  render();
  await settle();

  function all(match: (node: Node) => boolean, nodes: Child[] = tree): Node[] {
    return nodes.flatMap((node) => {
      if (typeof node === "string") return [];
      const nested = Object.values(node.props).flatMap((held) =>
        isRendered(held) ? all(match, held) : [],
      );
      return [
        ...(match(node) ? [node] : []),
        ...nested,
        ...all(match, node.children),
      ];
    });
  }
  const text = (node: Child): string =>
    typeof node === "string" ? node : node.children.map(text).join("");

  return {
    settle,
    all,
    text,
    tree: () => tree,
    byType: (type: string) => all((node) => node.type === type),
    one(type: string) {
      const found = all((node) => node.type === type);
      if (found.length !== 1)
        throw new Error(`Expected one ${type}, found ${found.length}`);
      return found[0];
    },
    byClass: (name: string) =>
      all((node) =>
        String(node.props.className ?? "")
          .split(" ")
          .includes(name),
      ),
    /** The buttons (shared or native) whose visible text is exactly `label`. */
    buttons: (label: string) =>
      all(
        (node) =>
          (node.type === "Button" || node.type === "button") &&
          text(node).trim() === label,
      ),
    textContent: () => tree.map(text).join(" "),
    /** Calls a prop handler and lets what it started finish its first turns. */
    async fire(node: Node, prop: string, ...args: unknown[]) {
      const handler = node.props[prop] as (...a: unknown[]) => unknown;
      const result = handler(...args);
      await settle();
      return result;
    },
  };
}

export type Screen = Awaited<ReturnType<typeof mount>>;

/** A stable text form of what was rendered, to compare two versions of it. */
export function serialize(nodes: Child[], depth = 0): string {
  const pad = " ".repeat(depth);
  const value = (held: unknown): string => {
    if (typeof held === "function") return "fn";
    if (isRendered(held) && held.length > 0)
      return `[\n${serialize(held, depth + 2)}\n${pad}]`;
    if (
      typeof held === "object" &&
      held !== null &&
      Object.keys(held).join() === "current"
    )
      return "ref";
    return JSON.stringify(held, (_, item) =>
      typeof item === "function" ? "fn" : item,
    );
  };
  return nodes
    .map((node) => {
      if (typeof node === "string") return `${pad}${JSON.stringify(node)}`;
      const props = Object.keys(node.props)
        .sort()
        .filter((key) => node.props[key] !== undefined)
        .map((key) => ` ${key}=${value(node.props[key])}`)
        .join("");
      const head = `${pad}<${node.type}${node.key === null ? "" : ` key=${String(node.key)}`}${props}>`;
      return node.children.length
        ? `${head}\n${serialize(node.children, depth + 1)}`
        : head;
    })
    .join("\n");
}
