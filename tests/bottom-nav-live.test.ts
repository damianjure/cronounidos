import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

const read = (path: string) => readFileSync(path, "utf8");

// No DOM in this suite: the wiring is pinned on the source.
it("the «En vivo» tab is marked live and styled red from a token", () => {
  const shell = read("src/components/shell.tsx");
  expect(shell).toContain('live: entry.key === "enVivo"');
  expect(shell).toContain('data-live-link={live ? "" : undefined}');
  const css = readAppCss();
  expect(css).toMatch(
    /\.bottom-nav a\[data-live-link\]\s*\{[^}]*color:\s*var\(--live-nav\)/,
  );
  const tokens = read("src/app/tokens.css");
  expect(tokens.match(/--live-nav:/g)).toHaveLength(2);
});
