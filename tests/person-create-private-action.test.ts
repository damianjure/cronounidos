import { beforeEach, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/directory-invitation", () => ({
  sendDirectoryInvitation: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "org",
    client: {
      rpc,
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: null }) }),
          }),
        }),
      }),
    },
  }),
}));
import { createPerson } from "@/app/(interno)/personas/create-actions";

const form = (extra: Record<string, string> = {}) => {
  const f = new FormData();
  const base: Record<string, string> = {
    requestId: "00000000-0000-4000-8000-000000000001",
    firstName: "Ana",
    lastName: "Demo",
    active: "on",
    ...extra,
  };
  for (const [k, v] of Object.entries(base)) f.set(k, v);
  return f;
};
beforeEach(() => {
  rpc.mockReset();
  rpc.mockResolvedValue({
    data: "00000000-0000-4000-8000-0000000000aa",
    error: null,
  });
});

it("sends day, month, optional year and the trimmed note to the RPC", async () => {
  const r = await createPerson(
    { message: "" },
    form({
      birthdayDay: "5",
      birthdayMonth: "3",
      birthdayYear: "",
      note: " hola ",
    }),
  );
  expect(r.ok).toBe(true);
  expect(rpc.mock.calls[0][1].p_data).toMatchObject({
    birthday: { day: 5, month: 3, year: null },
    note: "hola",
  });
});
it("sends null for both when the form leaves them empty", async () => {
  await createPerson({ message: "" }, form());
  expect(rpc.mock.calls[0][1].p_data).toMatchObject({
    birthday: null,
    note: null,
  });
});
it("rejects an impossible date or a 281-character note before any RPC", async () => {
  const cases: Record<string, string>[] = [
    { birthdayDay: "31", birthdayMonth: "2" },
    { note: "x".repeat(281) },
  ];
  for (const extra of cases) {
    const r = await createPerson({ message: "" }, form(extra));
    expect(r.ok).toBeUndefined();
    expect(r.fieldErrors).toBeDefined();
  }
  expect(rpc).not.toHaveBeenCalled();
});

const team = "00000000-0000-4000-8000-0000000000b1";
const withTeam = (extra: Record<string, string>) =>
  form({ teams: JSON.stringify([{ teamId: team, roleIds: [] }]), ...extra });
it("sends the special role and the levels as the new access object", async () => {
  const levels = [{ teamId: team, level: "collaborator" }];
  await createPerson(
    { message: "" },
    withTeam({
      accessEnabled: "on",
      accessSpecial: "consulta",
      accessLevels: JSON.stringify(levels),
      accessEmail: "a@example.invalid",
    }),
  );
  expect(rpc.mock.calls[0][1].p_data.access).toEqual({
    email: "a@example.invalid",
    special: "consulta",
    levels,
  });
});
it("sends no access without accessEnabled and never a legacy role", async () => {
  await createPerson({ message: "" }, withTeam({ accessSpecial: "admin" }));
  expect(rpc.mock.calls[0][1].p_data.access).toBeNull();
});
it("rejects editor, planner and production requests before any RPC", async () => {
  for (const extra of [
    { accessRole: "editor" } as Record<string, string>,
    { accessRole: "planner" },
    { accessSpecial: "production" },
    { accessSpecial: "editor" },
  ]) {
    const r = await createPerson(
      { message: "" },
      withTeam({ accessEnabled: "on", ...extra }),
    );
    expect(r.ok).toBeUndefined();
    expect(r.fieldErrors).toBeDefined();
  }
  expect(rpc).not.toHaveBeenCalled();
});

it("rejects a birthday with month and year but no day, without calling the RPC", async () => {
  rpc.mockClear();
  const r = await createPerson(
    { message: "" },
    form({ birthdayMonth: "3", birthdayYear: "1990" }),
  );
  expect(r.ok).toBeUndefined();
  expect(r.fieldErrors?.birthday).toMatch(/día y el mes/);
  expect(rpc).not.toHaveBeenCalled();
});

it("tells the user they lack permission when the RPC is refused by RLS (42501)", async () => {
  rpc.mockResolvedValue({
    data: null,
    error: { code: "42501", message: "new row violates row-level security" },
  });
  const r = await createPerson({ message: "" }, form());
  expect(r.ok).toBeUndefined();
  expect(r.message).toMatch(/No tenés permiso/);
  expect(r.message).not.toMatch(/conexión/);
});
it("keeps the connection hint for other errors and thrown requests", async () => {
  rpc.mockResolvedValue({ data: null, error: { code: "08006", message: "x" } });
  expect((await createPerson({ message: "" }, form())).message).toMatch(
    /conexión/,
  );
  rpc.mockRejectedValue(new Error("network"));
  expect((await createPerson({ message: "" }, form())).message).toMatch(
    /conexión/,
  );
});
