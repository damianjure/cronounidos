import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
  upsert: vi.fn(),
  single: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
import { savePersonContact } from "@/app/(interno)/personas/actions";
const personId = "00000000-0000-4000-8000-000000000801";
function form(email = "demo@example.invalid") {
  const f = new FormData();
  f.set("personId", personId);
  f.set("email", email);
  f.set("phone", "");
  // A caller cannot choose the organization.
  f.set("orgId", "attacker-org");
  return f;
}
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "server-org",
    client: { rpc: m.rpc, from: m.from },
  });
  m.rpc.mockResolvedValue({ data: true, error: null });
  m.from.mockReturnValue({ upsert: m.upsert });
  m.upsert.mockReturnValue({ select: () => ({ maybeSingle: m.single }) });
  m.single.mockResolvedValue({ data: { person_id: personId }, error: null });
});
it("validates before accessing storage", async () => {
  expect(
    await savePersonContact({ message: "" }, form("invalid")),
  ).toMatchObject({ fieldErrors: { email: expect.any(String) } });
  expect(m.from).not.toHaveBeenCalled();
});
it.each([false, null])(
  "fails closed without contact-management/admin permission (%s)",
  async (data) => {
    m.rpc.mockResolvedValue({
      data,
      error: data === null ? { message: "private" } : null,
    });
    expect((await savePersonContact({ message: "" }, form())).ok).not.toBe(
      true,
    );
    expect(m.from).not.toHaveBeenCalled();
  },
);
it("uses server org, never Auth and confirms affected row", async () => {
  expect((await savePersonContact({ message: "" }, form())).ok).toBe(true);
  expect(m.upsert).toHaveBeenCalledWith(
    {
      org_id: "server-org",
      person_id: personId,
      email: "demo@example.invalid",
      phone: null,
    },
    { onConflict: "org_id,person_id" },
  );
  expect(m.rpc).toHaveBeenCalledWith("has_permission", {
    p_org: "server-org",
    p_permission: "manage_contacts",
    p_team: null,
  });
  expect(m.from).toHaveBeenCalledWith("person_contacts");
  expect(m.from).toHaveBeenCalledTimes(1);
});
it("reports zero rows and private failures without leaking details", async () => {
  m.single.mockResolvedValue({
    data: null,
    error: { message: "private storage detail" },
  });
  const result = await savePersonContact({ message: "" }, form());
  expect(result).toMatchObject({
    message: expect.stringContaining("Tus datos siguen acá"),
  });
  expect(JSON.stringify(result)).not.toContain("private storage");
});
