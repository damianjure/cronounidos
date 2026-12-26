import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

// Revisión general, tanda 3 (22/12/2026). Measured in the app at 360 px.
const css = readAppCss();

it("Contenidos keeps 8 px between cards, not the 32 of a page stack", () => {
  expect(css).toMatch(
    /\.stack\.enlaces-list \{[^}]*gap: var\(--space-2\)[^}]*\}/,
  );
});

it("«···» sits beside the title, not alone in a line above the tabs", () => {
  for (const page of [
    "src/app/(interno)/cronograma/[id]/equipos/[teamId]/page.tsx",
  ]) {
    const source = readFileSync(page, "utf8");
    const heading = source.slice(
      source.indexOf("page-heading page-heading-detail meeting-heading"),
      source.indexOf("<MeetingNav"),
    );
    expect(heading, page).toContain("<MeetingMore");
    expect(
      source.slice(source.indexOf("<MeetingNav")).split("/>")[0],
      page,
    ).toContain("share={false}");
  }
  // Material uses the meeting's shared heading (25/12/2026).
  expect(
    readFileSync("src/app/(interno)/material/[id]/page.tsx", "utf8"),
  ).toMatch(/<MeetingHeading[\s\S]*?actions=\{<MeetingMore/);
});
