import { beforeEach, expect, it, vi } from "vitest";
import { isValidElement, type ReactNode } from "react";

// No DOM here: the components are called as functions, with state kept by call
// order, and their buttons clicked through the element tree.
const m = vi.hoisted(() => ({ slots: [] as unknown[], at: 0 }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useState: (initial: unknown) => {
    const at = m.at++;
    if (!(at in m.slots)) m.slots[at] = initial;
    return [
      m.slots[at],
      (next: unknown) => {
        m.slots[at] = typeof next === "function" ? next(m.slots[at]) : next;
      },
    ];
  },
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/meeting/meeting-desk", () => ({ useWide: () => true }));

import {
  CatalogDesk,
  EntryDetail,
  type CatalogEntry,
} from "@/components/contenidos/catalog-desk";

type Props = Record<string, unknown> & { children?: ReactNode };
const all = (node: ReactNode): { props: Props }[] => {
  if (Array.isArray(node)) return node.flatMap(all);
  if (!isValidElement<Props>(node)) return [];
  return [node, ...all(node.props.children)];
};
const call = <T>(render: () => T) => {
  m.at = 0;
  return render();
};
const click = (node: { props: Props } | undefined) =>
  (node!.props.onClick as () => void)();
const entry = (id: string): CatalogEntry => ({
  id,
  title: `Recurso ${id}`,
  sub: "Enlace",
  note: null,
  icon: "link",
  used: "Sin usar todavía",
  image: null,
  link: { href: "https://example.test/a", external: true },
  places: [],
  body: `formulario ${id}`,
});

beforeEach(() => {
  m.slots = [];
});

it("keeps the form closed until «Editar»", () => {
  const draw = () => all(call(() => EntryDetail({ entry: entry("a") })));
  const edit = () => draw().find((n) => n.props["aria-expanded"] !== undefined);
  const forms = () => draw().filter((n) => n.props.children === "formulario a");
  expect(edit()?.props["aria-expanded"]).toBe(false);
  expect(forms()).toEqual([]);
  click(edit());
  expect(edit()?.props["aria-expanded"]).toBe(true);
  expect(forms()[0].props.hidden).toBe(false);
  // Closing hides the form and keeps what was typed in it.
  click(edit());
  expect(forms()[0].props.hidden).toBe(true);
});

it("keeps an item's form in place when another one is chosen", () => {
  vi.stubGlobal("location", { href: "http://x/recursos?tab=contenidos" });
  vi.stubGlobal("history", { replaceState: vi.fn() });
  const render = () =>
    CatalogDesk({
      kind: "resources",
      label: "Recursos",
      one: "recurso",
      many: "recursos",
      entries: [entry("a"), entry("b")],
      add: null,
      help: null,
      children: null,
    });
  // A state set during render shows on the next one.
  const draw = () => {
    call(render);
    return all(call(render));
  };
  const items = () =>
    draw()
      .filter((n) => n.props.className === "library-item")
      .map((n) => n.props.hidden);
  expect(items()).toEqual([false]);
  click(draw().filter((n) => n.props.className === "work-row")[1]);
  expect(items()).toEqual([true, false]);
});
