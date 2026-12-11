import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// axe `aria-prohibited-attr` (audit 10/12/2026): a generic element cannot be
// named. Every aria-label in the Personas team card must sit on a named role.
it("the participation lead block in Personas is a named group, not a bare div", () => {
  const src = readFileSync("src/components/meeting/positions-team.tsx", "utf8");
  expect(src).not.toMatch(/<(div|span|p)(?![^>]*\brole=)[^>]*\baria-label=/);
  expect(src).toMatch(
    /<div\s+role="group"\s+aria-label=\{`Responsable de participación de \$\{team\.name\}`\}/,
  );
});
