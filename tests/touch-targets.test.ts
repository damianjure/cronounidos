import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { cssValue } from "./helpers/css-rules";
import { readAppCss } from "./helpers/app-css";

const css = readAppCss();
const read = (path: string) => readFileSync(path, "utf8");
const rule = (selector: string) =>
  css.match(
    new RegExp(`^${selector.replace(/[.[\]]/g, "\\$&")}\\s*\\{[^}]*\\}`, "m"),
  )?.[0] ?? "";

it("keeps the header logo at least 44px tall", () => {
  expect(rule(".logo")).toMatch(/min-height:\s*44px/);
});
it("gives standalone text links a 44px touch target", () => {
  expect(css).toMatch(
    /\.touch-link,\s*\.check-row\s*\{[^}]*min-height:\s*44px/,
  );
  // Inicio and Avisos have no loose underlined link left (screen standard,
  // 04/12/2026): they are whole rows, buttons or the back chip.
  for (const file of [
    "src/app/(interno)/inicio/page.tsx",
    "src/components/inicio/todo-rows.tsx",
    "src/components/inicio/pending-view.tsx",
    "src/components/inicio/home-notices.tsx",
    "src/components/inicio/home-now.tsx",
    "src/components/inicio/home-todo.tsx",
    "src/components/bandeja/feedback.tsx",
    "src/components/inicio/after-folds.tsx",
  ]) {
    expect(read(file)).not.toContain('className="touch-link"');
    expect(read(file)).not.toContain('className="link-action"');
  }
  expect(css).toMatch(/\.main \.tap-row > a[^{]*\{[^}]*min-height:\s*44px/);
});
it("gives checkbox rows a 44px touch target", () => {
  expect(css).toMatch(
    /\.touch-link,\s*\.check-row\s*\{[^}]*min-height:\s*44px/,
  );
  expect(read("src/components/directory/directory-form.tsx")).toContain(
    'className="check-row"',
  );
});
it("wraps the invitation form's inputs in a field so they get the control height", () => {
  expect(read("src/components/directory/person-create-panel.tsx")).toMatch(
    /<div className="field">\s*<label htmlFor=\{`\$\{id\}-\$\{name\}`\}>/,
  );
});
it("keeps calendar day buttons wide enough on phones", () => {
  expect(css).toMatch(
    /@media\s*\(max-width:\s*700px\)\s*\{[^@]*\.calendar-day h3\s*\{\s*padding:\s*0/,
  );
});
it("announces calendar days with a readable date, not the ISO string", () => {
  const source = read("src/components/calendar/calendar-month.tsx");
  expect(source).not.toContain("aria-label={`Ver reuniones del ${day}`}");
  expect(source).toContain("Ver reuniones del ${dayLabel(day)}");
});
it("gives the program logo a descriptive alternative text", () => {
  expect(read("src/components/share-program/program-preview.tsx")).toContain(
    'alt="Logo de la organización"',
  );
});
it("raises loose links, pills and forward links to 44px on phones", () => {
  const block = css.slice(css.lastIndexOf("/* Phones: loose text links"));
  expect(block).toMatch(/@media\s*\(max-width:\s*700px\)/);
  for (const selector of [
    ".forward-link",
    ".directory-summary-pending",
    "main p > a:only-child",
    "main li > a:first-child",
  ])
    expect(block).toContain(selector);
  expect(block).toMatch(/min-height:\s*44px/);
});
it("marks the loose notice links of the Bandeja as touch links", () => {
  // The old Avisos had three loose links (answer, change, open); they went
  // with its cards. The one left is the swap card's, and the notice row is a
  // whole row with no loose link.
  const source = read("src/components/bandeja/cambio.tsx");
  expect(
    source.match(/className="(?:button-text )?touch-link"/g)?.length,
  ).toBeGreaterThanOrEqual(1);
  expect(read("src/components/bandeja/notice-row.tsx")).not.toContain(
    'className="link-action"',
  );
});

// T4-3: 44px targets only where the Android pass measured them small (F9-11).
// Local selectors: `.icon-button` and the ghost button stay as they are.
// The target is as wide as the row and as tall as the gap between two rows
// (32px), so it never covers a neighbour's duration or «Mover» (DESIGN.md).
it("«+ agregar después» is a full-row target that fits the gap, drawn as a small dot", () => {
  expect(cssValue(".editor-insert-row button", "min-height")).toBe("32px");
  expect(cssValue(".editor-insert-row button", "width")).toBe("100%");
  expect(cssValue(".editor-insert-row button::before", "width")).toBe("24px");
});
it("the next-meeting card title on /inicio is a 44px link", () => {
  expect(cssValue(".home-card-head h3 a", "min-height")).toBe("44px");
  expect(cssValue(".home-card-head h3 a", "display")).toBe("inline-flex");
});
it("person and team-member links on /personas are 44px links", () => {
  for (const sel of ["a.directory-person-link", ".directory-team-member a"]) {
    expect(cssValue(sel, "min-height"), sel).toBe("44px");
    expect(cssValue(sel, "display"), sel).toBe("inline-flex");
  }
});
it("the global ghost button is untouched (its border lives in local selectors)", () => {
  expect(cssValue(".button-ghost", "border")).toBeUndefined();
  expect(cssValue(".button-ghost", "min-height")).toBeUndefined();
});
