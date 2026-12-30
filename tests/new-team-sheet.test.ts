import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The real sheet, driven by its own handlers: the state lives in this array and
// every tap renders again.
const hooks = vi.hoisted(() => ({ cells: [] as unknown[], at: 0 }));
vi.mock("react", async (original) => {
  const cell = (first: unknown) => {
    const at = hooks.at++;
    if (!(at in hooks.cells))
      hooks.cells[at] = typeof first === "function" ? first() : first;
    return at;
  };
  return {
    ...(await original<typeof import("react")>()),
    useState: (first: unknown) => {
      const at = cell(first);
      return [
        hooks.cells[at],
        (next: unknown) => {
          hooks.cells[at] =
            typeof next === "function" ? next(hooks.cells[at]) : next;
        },
      ];
    },
    useRef: (first: unknown) => hooks.cells[cell({ current: first })],
    useTransition: () => [false, (run: () => Promise<void>) => void run()],
    useId: () => "id",
  };
});
const m = vi.hoisted(() => ({
  create: vi.fn(),
  join: vi.fn(),
  push: vi.fn(),
  open: null as string | null,
  screens: [] as unknown[],
  keepTour: vi.fn(),
  unsaved: () => false as boolean,
}));
vi.mock("@/app/(interno)/personas/new-team-actions", () => ({
  createTeam: m.create,
  joinTeam: m.join,
}));
vi.mock("@/components/tour/teams-tour", () => ({
  useTeamsTour: (screen: unknown) => {
    if (m.screens.at(-1) !== screen) m.screens.push(screen);
    return m.keepTour;
  },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: m.push }) }));
// Only what the sheet asks of the stack: closing runs the given step, or the
// one for a sheet closed by the person.
vi.mock("@/components/ui/detail-sheet", () => ({ DetailSheet: () => null }));
vi.mock("@/components/ui/use-guarded-stack", () => ({
  useGuardedStack: (
    unsaved: () => boolean,
    { onClosed }: { onClosed: () => void },
  ) => {
    const close = (then?: () => void) => {
      m.open = null;
      (then ?? onClosed)();
    };
    m.unsaved = unsaved;
    return {
      current: m.open,
      openRoot: (key: string) => (m.open = key),
      close,
      leave: () => close(),
      dialog: null,
    };
  },
}));
import { MemberChoices } from "@/components/directory/member-choices";
import { NewTeamSheet } from "@/components/directory/new-team-sheet";
import { DetailSheet } from "@/components/ui/detail-sheet";

type Props = Record<string, unknown> & { children?: ReactNode };
const isElement = (node: unknown): node is ReactElement<Props> =>
  !!node && typeof node === "object" && "props" in node;
const nodes = (node: ReactNode): ReactElement<Props>[] =>
  Array.isArray(node)
    ? node.flatMap(nodes)
    : isElement(node)
      ? [node, ...nodes(node.props.children)]
      : [];
const text = (node: ReactNode): string =>
  Array.isArray(node)
    ? node.map(text).join("")
    : isElement(node)
      ? text(node.props.children)
      : typeof node === "string" || typeof node === "number"
        ? String(node)
        : "";

const tree = () => {
  hooks.at = 0;
  const all = nodes(NewTeamSheet({ home: "personas", canRoles: true }));
  return all.flatMap((n) => [n, ...nodes(n.props.footer as ReactNode)]);
};
const named = (name: string) => {
  const found = tree().find((n) => n.props.onClick && text(n) === name);
  if (!found) throw new Error(`No button «${name}»`);
  return found.props;
};
const tap = (name: string) => (named(name).onClick as () => void)();
const type = (maxLength: number, value: string) =>
  (
    tree().find((n) => n.props.maxLength === maxLength)!.props.onChange as (
      e: unknown,
    ) => void
  )({ target: { value } });
const settle = () => new Promise((done) => setTimeout(done));
const send = async (value = "") => {
  const form = tree().find((n) => n.type === "form")!;
  (form.props.onSubmit as (e: unknown) => void)({
    preventDefault: () => undefined,
    nativeEvent: { submitter: { value } },
  });
  await settle();
};
const sheet = () => tree().find((n) => n.type === DetailSheet)?.props;
const alert = () =>
  text(tree().find((n) => n.props.role === "alert")?.props.children);
const there = "/personas?view=equipos&team=t1&ok=equipo-creado";

beforeEach(() => {
  hooks.cells = [];
  m.open = null;
  m.screens = [];
  vi.resetAllMocks();
  vi.stubGlobal("requestAnimationFrame", () => 0);
  // Like the action: no list of people when nobody is going to be added.
  m.create.mockImplementation(async (input: { people: boolean }) => ({
    ok: true,
    team: { id: "t1", name: "Recepción" },
    people: input.people ? [{ id: "ana", name: "Ana Prueba" }] : null,
  }));
  tap("Equipo nuevo");
  type(60, "Recepción");
});

describe("«Equipo nuevo»", () => {
  // The guided tour follows these: none while the new team is opening.
  it("tells the tour which screen is up, and hands it on with the team", async () => {
    tree();
    await send();
    expect(m.keepTour).toHaveBeenCalledTimes(1);
    (sheet()!.onClose as () => void)();
    tree();
    expect(m.screens).toEqual(["list", "sheet", "people", null]);
  });

  it("hands the tour on when the team was made but its roles were not", async () => {
    m.create.mockResolvedValue({ ok: false, saved: "t1", message: "x" });
    await send();
    expect(m.keepTour).toHaveBeenCalledTimes(1);
  });

  it("does not hand the tour on when nothing was created", async () => {
    m.create.mockResolvedValue({ ok: false, message: "x" });
    await send();
    expect(m.keepTour).not.toHaveBeenCalled();
  });

  it("sends the roles, also the one typed and not added, then adds people", async () => {
    type(100, "Puerta");
    tap("+ Otra función");
    type(100, "Sala");
    await send();
    expect(m.create).toHaveBeenCalledWith({
      name: "Recepción",
      roles: ["Puerta", "Sala"],
      saved: undefined,
      people: true,
    });
    expect(sheet()?.title).toBe("Sumar a Recepción");
    const choices = tree().find((n) => n.type === MemberChoices)!;
    (choices.props.onChange as (ids: string[]) => void)(["ana"]);
    m.join.mockResolvedValue(true);
    tap("Agregar 1 persona");
    await settle();
    expect(m.join).toHaveBeenCalledWith({ team: "t1", people: ["ana"] });
    expect(m.push).toHaveBeenCalledWith(there);
  });

  it("«Crear sin personas» opens the team", async () => {
    await send("solo");
    expect(m.create).toHaveBeenCalledWith(
      expect.objectContaining({ people: false }),
    );
    expect(m.push).toHaveBeenCalledWith(there);
  });

  it("«Reintentar» sends the team already created, with its name fixed", async () => {
    m.create.mockResolvedValueOnce({
      ok: false,
      message: "Faltó",
      saved: "t1",
    });
    await send();
    expect(alert()).toBe("Faltó");
    expect(tree().some((n) => text(n) === "Reintentar")).toBe(true);
    expect(tree().find((n) => n.props.maxLength === 60)!.props.readOnly).toBe(
      true,
    );
    await send();
    expect(m.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ saved: "t1" }),
    );
  });

  it("closing it opens the team only when one was created", async () => {
    (sheet()!.onClose as () => void)();
    expect(m.push).not.toHaveBeenCalled();
    tap("Equipo nuevo");
    type(60, "Recepción");
    await send();
    (sheet()!.onClose as () => void)();
    expect(m.push).toHaveBeenCalledWith(there);
  });

  it("asks before losing what was typed, not once the team exists", async () => {
    const unsaved = () => (tree(), m.unsaved());
    expect(unsaved()).toBe(true);
    type(60, " ");
    expect(unsaved()).toBe(false);
    type(100, "Anfitrión");
    expect(unsaved()).toBe(true);
    type(60, "Recepción");
    await send();
    expect(unsaved()).toBe(false);
  });

  it("a lost connection keeps what was written", async () => {
    m.create.mockRejectedValueOnce(new Error("offline"));
    await send();
    expect(alert()).toMatch(/^No pudimos confirmar/);
    expect(tree().find((n) => n.props.maxLength === 60)!.props.value).toBe(
      "Recepción",
    );
  });
});
