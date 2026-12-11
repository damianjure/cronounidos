import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const src = readFileSync("src/components/team/team-ready.tsx", "utf8");

it("asks before marking an incomplete team and keeps the plain form otherwise", () => {
  expect(src).toContain(
    'import { ConfirmForm } from "@/components/confirm-form"',
  );
  expect(src).toContain("meeting.required - meeting.confirmed");
  expect(src).toContain("description: missingWarning(missing)");
  expect(src).toContain('confirmLabel: "Marcar igual"');
  expect(src).toContain("missing > 0 ?");
  expect(src).toContain("<form action={markTeamReady}>");
});
