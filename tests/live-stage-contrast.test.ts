import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Phone test pass 09/12/2026 (B8): the stage drops the violet card background,
// but «Ahora» kept the card's dark foreground token (--live-now-fg is dark in
// the dark theme), so name, tag and progress bar were dark on dark.
const css = readFileSync("src/app/globals.css", "utf8");

describe("live stage keeps «Ahora» legible on the stage background", () => {
  it("re-points the emphasis foreground to the page text inside the stage", () => {
    const rule = css.match(
      /\.live-stage \.live-now\[data-active\]\s*\{([^}]*)\}/,
    );
    expect(rule).not.toBeNull();
    expect(rule![1]).toMatch(/--emphasis-fg:\s*var\(--text\)/);
    expect(rule![1]).toMatch(/--emphasis-muted:\s*var\(--muted\)/);
  });
});
