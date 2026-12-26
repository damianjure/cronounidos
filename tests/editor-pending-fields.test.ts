import { isValidElement, type ReactNode } from "react";
import { expect, it, vi } from "vitest";

// No DOM in this suite: just enough of the hooks to run «Campos de actividad».
const hooks = vi.hoisted(() => ({
  slots: [] as { value: unknown }[],
  index: 0,
  effects: [] as (() => void)[],
  report: vi.fn(),
}));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useState(initial: unknown) {
    const i = hooks.index++;
    const cell = (hooks.slots[i] ??= { value: initial });
    return [
      cell.value,
      (next: unknown) => {
        cell.value =
          typeof next === "function"
            ? (next as (v: unknown) => unknown)(cell.value)
            : next;
      },
    ];
  },
  useEffect(effect: () => void) {
    hooks.effects.push(effect);
  },
  useCallback: (fn: unknown) => fn,
  useContext: () => hooks.report,
  useId: () => "campo",
}));

import { CustomFields } from "../src/components/editor/custom-fields";

type Props = {
  children?: ReactNode;
  value?: string;
  placeholder?: string;
  onChange?: (e: { target: { value: string } }) => void;
};
function find(
  node: ReactNode,
  match: (p: Props) => boolean,
): Props | undefined {
  if (Array.isArray(node)) return node.map((n) => find(n, match)).find(Boolean);
  if (!isValidElement<Props>(node)) return;
  return match(node.props) ? node.props : find(node.props.children, match);
}
function render() {
  hooks.index = 0;
  const tree = CustomFields({
    schema: [],
    values: {},
    onSchema: vi.fn(),
    onValues: vi.fn(),
    disabled: false,
  });
  hooks.effects.splice(0).forEach((effect) => effect());
  return tree;
}

it("reports a field typed and not added, and its removal", () => {
  const key = () => find(render(), (p) => p.placeholder === "ejemplo_campo")!;
  const input = key();
  expect(hooks.report).toHaveBeenLastCalledWith("campo", false);
  input.onChange!({ target: { value: "salon" } });
  key();
  expect(hooks.report).toHaveBeenLastCalledWith("campo", true);
  key().onChange!({ target: { value: "  " } });
  key();
  expect(hooks.report).toHaveBeenLastCalledWith("campo", false);
});
