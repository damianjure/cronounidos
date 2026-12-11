import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const src = readFileSync("src/components/team/team-ready.tsx", "utf8");

it("«Marcar listo» is always the outline (secondary) button, in both the plain and the confirm path", () => {
  // One SubmitButton is shared by the plain form and the ConfirmForm path.
  expect(src.match(/<SubmitButton/g)).toHaveLength(1);
  expect(src).toContain('variant="outline"');
  expect(src).not.toContain('"default"');
  expect(src).not.toMatch(/variant=\{/);
  expect(src).toContain("<form action={markTeamReady}>");
  expect(src).toContain("<ConfirmForm");
});
