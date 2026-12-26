import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  revalidate: vi.fn(),
  send: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@/lib/directory-invitation", () => ({
  sendDirectoryInvitation: m.send,
}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "o",
    client: { rpc: m.rpc },
  }),
}));
import {
  addTeamPerson,
  joinTeamAccount,
  type NewTeamPerson,
} from "@/app/(interno)/mi-area/invitaciones-actions";

const T = "11111111-1111-4111-8111-111111111111";
const P = "22222222-2222-4222-8222-222222222222";
const R = "33333333-3333-4333-8333-333333333333";
const person = (over: Partial<NewTeamPerson> = {}): NewTeamPerson => ({
  team: T,
  firstName: " Lucía ",
  lastName: "Prueba",
  email: "l@example.invalid",
  roles: [R],
  ...over,
});
const called = () => m.rpc.mock.calls.map(([name]) => name);
const fail = (name: string, error: unknown = { code: "42501" }) =>
  m.rpc.mockImplementation(async (rpc: string) =>
    rpc === name ? { data: null, error } : { data: P, error: null },
  );
beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockResolvedValue({ data: P, error: null });
  m.send.mockResolvedValue({ ok: true, message: "hecho" });
});

it("creates the person, saves the functions and invites, in one step", async () => {
  expect(await addTeamPerson(person())).toEqual({
    ok: true,
    personId: P,
    existingAccount: false,
  });
  expect(m.rpc.mock.calls).toEqual([
    [
      "create_team_person",
      {
        p_org: "o",
        p_team: T,
        p_first: "Lucía",
        p_last: "Prueba",
        p_email: "l@example.invalid",
        p_allow_duplicate: false,
      },
    ],
    [
      "set_person_team_functions",
      { p_org: "o", p_team: T, p_person: P, p_expected: [], p_roles: [R] },
    ],
    [
      "invite_person_access",
      {
        p_org: "o",
        p_person: P,
        p_email: "l@example.invalid",
        p_special: null,
        // Only ever an Integrante of this team.
        p_levels: [{ team: T, level: "collaborator" }],
      },
    ],
  ]);
  expect(m.send).toHaveBeenCalledTimes(1);
  expect(m.revalidate).toHaveBeenCalledWith("/mi-area/equipo");
});

it("without an email it only adds the person: nobody is invited", async () => {
  const r = await addTeamPerson(person({ email: null, roles: [] }));
  expect(r).toMatchObject({ ok: true, personId: P });
  expect(called()).toEqual(["create_team_person"]);
  expect(m.send).not.toHaveBeenCalled();
});

it("says when the invited email already had an account", async () => {
  m.send.mockResolvedValue({ ok: true, message: "x", existingAccount: true });
  expect(await addTeamPerson(person())).toMatchObject({
    ok: true,
    existingAccount: true,
  });
});

it("a duplicate creates nothing until someone says it is another person", async () => {
  fail("create_team_person", { code: "CU501", message: "Duplicate" });
  expect(await addTeamPerson(person())).toMatchObject({
    ok: false,
    duplicate: true,
  });
  expect(called()).toEqual(["create_team_person"]);
  m.rpc.mockReset().mockResolvedValue({ data: P, error: null });
  await addTeamPerson(person({ allowDuplicate: true }));
  expect(m.rpc.mock.calls[0][1]).toMatchObject({ p_allow_duplicate: true });
});

it("any other refusal is generic and goes no further", async () => {
  fail("create_team_person");
  const r = await addTeamPerson(person());
  expect(r).toEqual({
    ok: false,
    message: "No pudimos agregar a la persona a este equipo.",
  });
  expect(called()).toEqual(["create_team_person"]);
});

it("if the functions fail, the person stays, the invitation still goes out and only the functions are retried", async () => {
  fail("set_person_team_functions");
  const r = await addTeamPerson(person());
  expect(r).toMatchObject({
    ok: false,
    saved: { personId: P, functions: false, invited: true },
  });
  m.rpc.mockReset().mockResolvedValue({ data: P, error: null });
  const saved = (r as { saved: NewTeamPerson["saved"] }).saved;
  expect(await addTeamPerson(person({ saved }))).toMatchObject({ ok: true });
  expect(called()).toEqual(["set_person_team_functions"]);
  expect(m.send).toHaveBeenCalledTimes(1);
});

it("if the invitation fails, retrying only invites: the person is never created twice", async () => {
  m.send.mockResolvedValue({ message: "Persona guardada. No se envió." });
  const r = await addTeamPerson(person());
  expect(r).toMatchObject({
    ok: false,
    message: expect.stringContaining("No se envió"),
    saved: { personId: P, functions: true, invited: false },
  });
  m.rpc.mockClear();
  m.send.mockResolvedValue({ ok: true, message: "hecho" });
  const saved = (r as { saved: NewTeamPerson["saved"] }).saved;
  expect(await addTeamPerson(person({ saved }))).toMatchObject({ ok: true });
  expect(called()).toEqual(["invite_person_access"]);
});

it("invalid input never reaches the database", async () => {
  for (const bad of [
    { team: "x" },
    { firstName: "" },
    { lastName: "  " },
    { email: "no-es-correo" },
    { roles: ["x"] },
  ] satisfies Partial<NewTeamPerson>[])
    expect(await addTeamPerson(person(bad))).toMatchObject({ ok: false });
  expect(m.rpc).not.toHaveBeenCalled();
});

it("adds someone with an account as Integrante, or says it could not", async () => {
  m.rpc.mockResolvedValue({ data: null, error: null });
  expect(await joinTeamAccount({ team: T, user: P })).toBe(true);
  expect(m.rpc).toHaveBeenCalledWith("save_area_member", {
    p_team: T,
    p_user: P,
    p_level: "collaborator",
  });
  expect(m.revalidate).toHaveBeenCalledWith("/mi-area/equipo");
  fail("save_area_member");
  expect(await joinTeamAccount({ team: T, user: P })).toBe(false);
  m.rpc.mockClear();
  expect(await joinTeamAccount({ team: "x", user: P })).toBe(false);
  expect(m.rpc).not.toHaveBeenCalled();
});
