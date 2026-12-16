import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// A65: Calendar / the published view opens the published program. It must not
// turn into the live console, even while the meeting is running; the console
// lives only under «En vivo».
describe("published view stays separate from the live console", () => {
  for (const file of [
    "src/app/(interno)/cronograma/[id]/ver/consultation.tsx",
    "src/app/(interno)/calendario/page.tsx",
    "src/components/calendar/calendar-month.tsx",
  ])
    it(`${file} never renders the live console`, () => {
      const source = readFileSync(file, "utf8");
      expect(source).not.toMatch(/components\/live\//);
      expect(source).not.toMatch(
        /LiveConsole|get_live_snapshot|transition_live/,
      );
    });
});
