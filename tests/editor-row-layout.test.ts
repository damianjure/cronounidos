import { expect, it } from "vitest";
import { cssValue } from "./helpers/css-rules";

const row = ".shell .editor-timeline .editor-block";
const squash = (v?: string) => v?.replace(/\s+/g, " ").trim();

it("the duration input sits at the right and spans both lines", () => {
  expect(squash(cssValue(row, "grid-template-areas"))).toBe(
    '"handle time title duration" "handle meta meta duration"',
  );
});
it("the title leaves room for the name line inside the 44px-plus tap area", () => {
  expect(cssValue(`${row} .block-select`, "min-height")).toBe("44px");
  expect(cssValue(".block-meta", "min-height")).toBe("24px");
});
it("the people line is a single ellipsized line", () => {
  expect(cssValue(".block-meta-line", "white-space")).toBe("nowrap");
  expect(cssValue(".block-meta-line", "text-overflow")).toBe("ellipsis");
  expect(cssValue(".block-meta-line", "overflow")).toBe("hidden");
});
it("«Sin responsable» stays readable: yellow text, never hidden", () => {
  expect(cssValue(".block-people-empty", "color")).toBe("var(--status-yellow)");
});
