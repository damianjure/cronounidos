import { expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// A leftover merge marker in STATUS.md once split the current entries and
// misled the next session. Every Markdown doc must be free of them.
const MARKER = /^(<{7}|\|{7}|>{7})( |$)/m;

const markdown = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return markdown(path);
    return entry.name.endsWith(".md") ? [path] : [];
  });

it("ningún documento tiene marcas de conflicto de git", () => {
  const files = [
    ...markdown("docs"),
    ...readdirSync(".").filter((name) => name.endsWith(".md")),
  ];
  const withMarkers = files.filter((path) =>
    MARKER.test(readFileSync(path, "utf8")),
  );
  expect(withMarkers).toEqual([]);
});

it("la regla detecta las tres marcas y no confunde un separador", () => {
  expect(MARKER.test("a\n<<<<<<< HEAD\nb")).toBe(true);
  expect(MARKER.test("a\n||||||| parent of 3f81fd3\nb")).toBe(true);
  expect(MARKER.test("a\n>>>>>>> main\nb")).toBe(true);
  expect(MARKER.test("Título\n=======\n")).toBe(false);
});
