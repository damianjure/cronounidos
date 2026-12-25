import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

it("meeting title links in the schedule list are 44px tall on phones", () => {
  const css = readAppCss();
  const m = css.match(
    /@media \(max-width: 767px\) \{\s*\.schedule-row-main h3 a \{([^}]*)\}/,
  );
  expect(m?.[1]).toContain("min-height: 44px");
});
