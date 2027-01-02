import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

// Every sheet filled 94 % of the screen whatever it held (owner, 02/01/2027).
it("a sheet measures what it holds; only what changes while open stays tall", () => {
  const css = readAppCss();
  const heights = [
    ...css.matchAll(
      /^(\.detail-sheet:not\(\.detail-sheet-side\)[^{\n]*)\{ height: ([^;]+); \}/gm,
    ),
  ].map((match) => [match[1].trim(), match[2]]);
  expect(heights).toEqual([
    [".detail-sheet:not(.detail-sheet-side)", "fit-content"],
    [
      '.detail-sheet:not(.detail-sheet-side):has(.detail-section-nav, .song-open, .sheet-loading, input[type="search"], [role="combobox"])',
      "94dvh",
    ],
  ]);
});
