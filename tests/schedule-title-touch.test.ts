import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("meeting title links in the schedule list are 44px tall on phones", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const m = css.match(
    /@media \(max-width: 767px\) \{\s*\.schedule-row-main h3 a \{([^}]*)\}/,
  );
  expect(m?.[1]).toContain("min-height: 44px");
});
