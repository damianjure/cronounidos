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
const t2 = "00000000-0000-4000-8000-000000000002";
const acc = (extra: object) => ({
  ...data,
  teams: [{ teamId: id, roleIds: [] }],
  access: { email: "", special: null, levels: [], ...extra },
});
it("accepts a special role and per-team levels only on teams of the person", () => {
  for (const extra of [
    { special: "admin" },
    { special: "consulta" },
    { levels: [{ teamId: id, level: "responsible" }] },
    { levels: [{ teamId: id, level: "collaborator" }] },
    {},
  ])
    expect(personCreateInput.safeParse(acc(extra)).success).toBe(true);
  expect(personCreateInput.parse(acc({})).access).toMatchObject({
    special: null,
    levels: [],
  });
});
it("rejects legacy profiles, production, unknown levels, duplicates and foreign teams", () => {
  for (const extra of [
    { role: "editor" },
    { role: "planner", teamId: null },
    { role: "admin" },
    { special: "production" },
    { special: "editor" },
    { levels: [{ teamId: id, level: "owner" }] },
    { levels: [{ teamId: id, level: "viewer" }] },
    {
      levels: [
        { teamId: id, level: "viewer" },
        { teamId: id, level: "collaborator" },
      ],
    },
    { levels: [{ teamId: t2, level: "viewer" }] },
  ])
    expect(personCreateInput.safeParse(acc(extra)).success).toBe(false);
});
it("validates private contacts", () => {
  for (const change of [
    { email: "invalid" },
    { phone: "123" },
    { firstName: " " },
  ])
    expect(personCreateInput.safeParse({ ...data, ...change }).success).toBe(
      false,
    );
});
