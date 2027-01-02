import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

// «Otro día» (availability): the date field stood 7 px taller than its button.
it("a date field beside its button is as tall as the button", () => {
  const rule = readAppCss().match(
    /\.main :is\(\.day-answers-other, \.day-picker-extra\) input \{([^}]*)\}/,
  )?.[1];
  expect(rule).toContain("min-height: var(--size-touch)");
  expect(rule).toContain("padding-block: var(--space-1)");
});
