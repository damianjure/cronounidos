import { expect, it } from "vitest";
import { teamMembersInput } from "../src/lib/directory-input";
const teamId = "90000000-0000-4000-8000-000000000001";
const personId = "90000000-0000-4000-8000-000000000002";
it("alta múltiple valida UUIDs, no acepta duplicados, vacíos ni lotes excesivos", () => {
  expect(
    teamMembersInput.safeParse({ teamId, personIds: [personId] }).success,
  ).toBe(true);
  expect(teamMembersInput.safeParse({ teamId, personIds: [] }).success).toBe(
    false,
  );
  expect(
    teamMembersInput.safeParse({ teamId, personIds: [personId, personId] })
      .success,
  ).toBe(false);
  expect(
    teamMembersInput.safeParse({ teamId: "otro", personIds: [personId] })
      .success,
  ).toBe(false);
  expect(
    teamMembersInput.safeParse({ teamId, personIds: ["otra-persona"] }).success,
  ).toBe(false);
  expect(
    teamMembersInput.safeParse({
      teamId,
      personIds: Array.from(
        { length: 101 },
        (_, i) => `90000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
      ),
    }).success,
  ).toBe(false);
});
