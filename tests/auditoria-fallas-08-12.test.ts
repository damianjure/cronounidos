import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Design audit of 08/12/2026 (item 3 of the pending list): the editor's phone
// title is a 28 px h1, the schedule in its metadata fold is 800 (not 900),
// and Feedback del equipo links back to «Mi feedback» with a button.
const css = readFileSync("src/app/globals.css", "utf8");

it("sizes the editor's phone title like a screen h1", () => {
  expect(css).toContain(
    ".main .editor-mobile-heading h1 { font-size: var(--text-xl); }",
  );
});

it("keeps the metadata schedule at 800", () => {
  expect(css).toContain(
    ".editor-metadata > summary strong { font-weight: var(--weight-heavy); }",
  );
});

it("Feedback del equipo uses an outline button, not a loose link", () => {
  const page = readFileSync(
    "src/app/(interno)/feedback/admin/page.tsx",
    "utf8",
  );
  expect(page).toMatch(
    /<Button asChild variant="outline">\s*<Link href="\/respuestas\?tab=feedback">Mi feedback<\/Link>/,
  );
});
