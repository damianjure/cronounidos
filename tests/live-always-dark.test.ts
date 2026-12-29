import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { ForceDarkTheme } from "@/components/force-dark-theme";

// Owner decision 08/12/2026: «En vivo va siempre oscuro». The live screens
// carry a marker and the dark tokens apply to the whole page through :has(),
// whatever theme the app uses, with no script and no flash.
const tokens = readFileSync("src/app/tokens.css", "utf8");

describe("live screens are always dark", () => {
  it("applies the dark tokens to the page that carries the marker", () => {
    expect(tokens).toMatch(
      /:root:has\(\[data-force-dark\]\),[^{}]*\n\.dark \{/,
    );
  });

  it("renders an invisible marker", () => {
    expect(renderToStaticMarkup(createElement(ForceDarkTheme))).toBe(
      '<span hidden="" data-force-dark=""></span>',
    );
  });

  it.each([
    "src/app/(interno)/cronograma/[id]/en-vivo/page.tsx",
    "src/app/(interno)/en-vivo/[id]/page.tsx",
  ])("%s renders the marker", (file) => {
    expect(readFileSync(file, "utf8")).toContain("<ForceDarkTheme />");
  });
});

// The theme script writes «color-scheme: light» inline on <html>, and an inline
// style beats the token file: native radios and selects stayed white in En vivo.
it("native controls go dark too, over the inline color-scheme", () => {
  const tokens = readFileSync("src/app/tokens.css", "utf8");
  const forced = tokens.slice(tokens.indexOf(":root:has([data-force-dark])"));
  expect(forced.slice(0, forced.indexOf("}"))).toContain(
    "color-scheme: dark !important;",
  );
});
