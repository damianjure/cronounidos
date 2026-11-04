import { expect, it } from "vitest";
import { cssValue } from "./helpers/css-rules";

it("block type cards use the control border for a visible edge", () => {
  expect(cssValue(".block-type-option", "border")).toBe(
    "1px solid var(--control)",
  );
});

it("demo notice is separated from the add buttons and its checkbox is a 44px aligned row", () => {
  expect(cssValue(".editor-demo-notice", "margin-top")).toBe("var(--space-4)");
  expect(cssValue(".editor-demo-notice label", "min-height")).toBe("44px");
  expect(cssValue(".editor-demo-notice label", "align-items")).toBe("center");
});

it("activity sheet separates meta line and action", () => {
  expect(
    cssValue(".detail-sheet-body > .muted:first-child", "margin-bottom"),
  ).toBe("var(--space-4)");
  expect(cssValue(".detail-sheet-body > .button", "margin-top")).toBe(
    "var(--space-4)",
  );
});
