import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory()
      ? files(path)
      : path.endsWith(".tsx")
        ? [path]
        : [];
  });

// `.button` is only the shape; the surface comes from a variant. A bare
// `className="button"` renders text with no background or border.
it("never renders a bare .button without a variant", () => {
  const offenders: string[] = [];
  for (const file of files("src")) {
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, i) => {
      if (!/className="button"/.test(line)) return;
      // The current-page tab in Cobertura is styled by `span.button[aria-current]`.
      if (/<span className="button" aria-current="page">/.test(line)) return;
      offenders.push(`${file}:${i + 1}`);
    });
  }
  expect(offenders).toEqual([]);
});
