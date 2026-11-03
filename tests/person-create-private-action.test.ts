import { beforeEach, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/directory-invitation", () => ({ sendDirectoryInvitation: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({ state: "approved", orgId: "org", client: { rpc } }),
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
  rpc.mockResolvedValue({ data: "00000000-0000-4000-8000-0000000000aa", error: null });
});

it("sends day, month, optional year and the trimmed note to the RPC", async () => {
  const r = await createPerson({ message: "" }, form({ birthdayDay: "5", birthdayMonth: "3", birthdayYear: "", note: " hola " }));
  expect(r.ok).toBe(true);
  expect(rpc.mock.calls[0][1].p_data).toMatchObject({ birthday: { day: 5, month: 3, year: null }, note: "hola" });
});
it("sends null for both when the form leaves them empty", async () => {
  await createPerson({ message: "" }, form());
  expect(rpc.mock.calls[0][1].p_data).toMatchObject({ birthday: null, note: null });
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
