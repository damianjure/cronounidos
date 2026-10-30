import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { isLength, tokenGroups } from "@/lib/design-system";

const css = `:root,
::backdrop {
  --bg: #f1f5f7;
  --radius: 12px;
  /* Live mode: always labelled. */
  --live-now-bg: #e3efff;
  color-scheme: light;
}
.dark {
  --bg: #101e29;
}
`;

it("groups tokens by their comment and pairs the dark value", () => {
  expect(tokenGroups(css)).toEqual([
    {
      title: "Base",
      tokens: [
        { name: "--bg", light: "#f1f5f7", dark: "#101e29" },
        { name: "--radius", light: "12px", dark: null },
      ],
    },
    {
      title: "Live mode: always labelled",
      tokens: [{ name: "--live-now-bg", light: "#e3efff", dark: null }],
    },
  ]);
});

it("reads every token of the real file", () => {
  const real = readFileSync("src/app/tokens.css", "utf8");
  const names = tokenGroups(real).flatMap((g) => g.tokens.map((t) => t.name));
  expect(names).toContain("--accent");
  expect(names).toContain("--scrim-sheet");
  expect(new Set(names).size).toBe(names.length);
});

it("tells lengths from colors", () => {
  expect(isLength("12px")).toBe(true);
  expect(isLength("1.75rem")).toBe(true);
  expect(isLength("#fff")).toBe(false);
});
