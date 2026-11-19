import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import {
  composeDragListeners,
  shouldBlurBeforeDrag,
} from "@/components/editor/sortable-block";

// T4-7 (F3-20, S5): with the keyboard open, pressing the drag handle must
// close it and still start the drag in the same gesture.
const el = (tagName: string, extra: Record<string, unknown> = {}) =>
  ({ tagName, ...extra }) as unknown as Element;

it("blurs only for a focused text field, select or editable element", () => {
  expect(shouldBlurBeforeDrag(el("INPUT"))).toBe(true);
  expect(shouldBlurBeforeDrag(el("TEXTAREA"))).toBe(true);
  expect(shouldBlurBeforeDrag(el("SELECT"))).toBe(true);
  expect(shouldBlurBeforeDrag(el("DIV", { isContentEditable: true }))).toBe(
    true,
  );
});
it("never blurs the handle itself, other buttons, the body or nothing", () => {
  expect(shouldBlurBeforeDrag(el("BUTTON"))).toBe(false);
  expect(shouldBlurBeforeDrag(el("BODY"))).toBe(false);
  expect(shouldBlurBeforeDrag(null)).toBe(false);
});
it("the composed handler blurs first and then calls the original dnd-kit one", () => {
  const calls: string[] = [];
  const original = vi.fn<(event: unknown) => void>(() => {
    calls.push("original");
  });
  const composed = composeDragListeners(
    { onMouseDown: original, onTouchStart: original, onPointerDown: original },
    () => calls.push("blur"),
  );
  composed.onMouseDown?.({});
  expect(calls).toEqual(["blur", "original"]);
  composed.onTouchStart?.({});
  composed.onPointerDown?.({});
  expect(original).toHaveBeenCalledTimes(3);
});
it("passes the event through and leaves listeners it does not own alone", () => {
  const event = { id: 1 };
  const original = vi.fn<(event: unknown) => void>();
  const other = vi.fn();
  const composed = composeDragListeners(
    { onMouseDown: original, onKeyDown: other },
    () => {},
  );
  composed.onMouseDown?.(event);
  expect(original).toHaveBeenCalledWith(event);
  expect(composed.onKeyDown).toBe(other);
});
it("tolerates a sortable without listeners", () => {
  expect(composeDragListeners(undefined, () => {})).toEqual({});
});
it("the handle spreads the composed listeners, never a handler of its own", () => {
  const src = readFileSync("src/components/editor/sortable-block.tsx", "utf8");
  expect(src).toMatch(/composeDragListeners\(\s*listeners/);
  expect(src).toMatch(/\{\.\.\.dragListeners\}/);
  expect(src).not.toMatch(/\{\.\.\.listeners\}/);
  expect(src).toContain(".blur()");
  // The original handler is invoked by the composition, after the blur.
  expect(src).toMatch(/beforeDrag\(event\);\s*handler\(event\)/);
});
