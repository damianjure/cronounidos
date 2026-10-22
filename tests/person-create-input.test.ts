import { expect, it } from "vitest";
import { personCreateInput } from "@/lib/person-create-input";
const id = "00000000-0000-4000-8000-000000000001";
const data = {
  requestId: id,
  firstName: " Ana ",
  lastName: "Demo",
  active: true,
  email: "",
  phone: "",
  teams: [],
  access: null,
};
it("normalizes optional contacts without inventing access", () => {
  expect(personCreateInput.parse(data)).toMatchObject({
    firstName: "Ana",
    email: null,
    phone: null,
    access: null,
  });
});
it("allows several functions but rejects duplicated teams/functions", () => {
  const team = {
    teamId: id,
    roleIds: [id, "00000000-0000-4000-8000-000000000002"],
  };
  expect(personCreateInput.safeParse({ ...data, teams: [team] }).success).toBe(
    true,
  );
  for (const teams of [[team, team], [{ ...team, roleIds: [id, id] }]])
    expect(personCreateInput.safeParse({ ...data, teams }).success).toBe(false);
});
it("requires a selected team for a leader and validates private contacts", () => {
  expect(
    personCreateInput.safeParse({
      ...data,
      access: { role: "leader", teamId: id, email: "" },
    }).success,
  ).toBe(false);
  for (const change of [
    { email: "invalid" },
    { phone: "123" },
    { firstName: " " },
    { access: { role: "owner", email: "", teamId: null } },
  ])
    expect(personCreateInput.safeParse({ ...data, ...change }).success).toBe(
      false,
    );
});
