import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Owner request 10/12/2026: on the stage view «Ahora» sits in its own card
// (panel surface, card edge, 16 px inside) so the first view is not a flat list.
const css = readFileSync("src/app/globals.css", "utf8");
const rule = (selector: string) =>
  [...css.matchAll(new RegExp(`${selector}\\s*\\{([^}]*)\\}`, "g"))]
    .map((m) => m[1])
    .at(-1) ?? "";

describe("live stage boxes «Ahora»", () => {
  it("gives the stage «Ahora» card a panel surface, card edge and 16 px padding", () => {
    const body = rule("\\.live-stage \\.live-card\\.live-now");
    expect(body).toMatch(/background:\s*var\(--panel\)/);
    expect(body).toMatch(/border:\s*1px solid var\(--card-edge\)/);
    expect(body).toMatch(/padding:\s*var\(--space-4\)/);
  });

  it("marks overtime with the overtime edge, keeping the panel surface", () => {
    const body = rule(
      "\\.live-stage \\.live-card\\.live-now\\[data-overtime\\]",
    );
    expect(body).toMatch(/border-color:\s*var\(--live-over-line\)/);
  });
});
