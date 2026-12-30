import { beforeEach, expect, it, vi } from "vitest";
import { remainingAdmins } from "@/lib/last-admin";

const m = vi.hoisted(() => ({ admin: vi.fn(), redirect: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAdmin: m.admin }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
import { revokePermission } from "../src/app/(interno)/administracion/actions";

const org = "10000000-0000-4000-8000-000000000001";
const grantId = "20000000-0000-4000-8000-000000000001";
const me = "30000000-0000-4000-8000-000000000001";
const other = "30000000-0000-4000-8000-000000000002";

const grant = (
  id: string,
  user: string,
  permission = "administer",
  team: string | null = null,
) => ({
  id,
  subject_user_id: user,
  permission,
  team_id: team,
});

// Generic query builder: every filter returns the chain; awaiting it yields the table's rows.
const fakeClient = (rows: Record<string, unknown[]>, target: unknown) => {
  const calls = { deleted: 0 };
  const from = (table: string) => {
    const state = { deleting: false };
    const c: Record<string, unknown> = {};
    for (const k of ["select", "eq", "neq", "is", "in"]) c[k] = () => c;
    c.delete = () => {
      state.deleting = true;
      return c;
    };
    c.maybeSingle = () => Promise.resolve({ data: target, error: null });
    c.then = (ok: (v: unknown) => unknown) => {
      if (state.deleting) calls.deleted += 1;
      return Promise.resolve({ data: rows[table] ?? [], error: null }).then(ok);
    };
    return c;
  };
  return { client: { from }, calls };
};
const revoke = async (ret?: string) => {
  const form = new FormData();
  form.set("orgId", org);
  form.set("grantId", grantId);
  if (ret !== undefined) form.set("ret", ret);
  await revokePermission(form).catch(() => undefined);
};
beforeEach(() => {
  vi.resetAllMocks();
  m.redirect.mockImplementation((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  });
});

it("counts the approved administrators that would remain", () => {
  const grants = [grant(grantId, me), grant("g2", other), grant("g3", other)];
  expect(remainingAdmins(grants, new Set([me, other]), grantId)).toBe(1);
  expect(remainingAdmins([grant(grantId, me)], new Set([me]), grantId)).toBe(0);
  // A suspended administrator does not count as a way back in.
  expect(
    remainingAdmins(
      [grant(grantId, me), grant("g2", other)],
      new Set([me]),
      grantId,
    ),
  ).toBe(0);
  // Team-scoped or non-administer grants are not administrators.
  expect(
    remainingAdmins(
      [grant(grantId, me), grant("g2", other, "administer", "t")],
      new Set([me, other]),
      grantId,
    ),
  ).toBe(0);
});

it("refuses to revoke the last administration grant", async () => {
  const target = grant(grantId, me);
  const { client, calls } = fakeClient(
    { permission_grants: [target], memberships: [{ user_id: me }] },
    target,
  );
  m.admin.mockResolvedValue(client);
  await revoke();
  expect(calls.deleted).toBe(0);
  expect(m.redirect).toHaveBeenCalledWith(
    "/personas?view=por-aprobar&error=ultimo-admin",
  );
});

it("revokes an administration grant when another approved administrator remains", async () => {
  const target = grant(grantId, me);
  const { client, calls } = fakeClient(
    {
      permission_grants: [target, grant("g2", other)],
      memberships: [{ user_id: me }, { user_id: other }],
    },
    target,
  );
  m.admin.mockResolvedValue(client);
  await revoke();
  expect(calls.deleted).toBe(1);
  expect(m.redirect).toHaveBeenCalledWith(
    "/personas?view=por-aprobar&ok=revocado",
  );
});

it("does not look at administrators when the grant is another permission", async () => {
  const target = grant(grantId, me, "plan");
  const { client, calls } = fakeClient({ permission_grants: [target] }, target);
  m.admin.mockResolvedValue(client);
  await revoke();
  expect(calls.deleted).toBe(1);
  expect(m.redirect).toHaveBeenCalledWith(
    "/personas?view=por-aprobar&ok=revocado",
  );
});

it("fails closed when the grant cannot be read", async () => {
  const { client, calls } = fakeClient({}, null);
  m.admin.mockResolvedValue(client);
  await revoke();
  expect(calls.deleted).toBe(0);
  expect(m.redirect).toHaveBeenCalledWith(
    "/personas?view=por-aprobar&error=revocar",
  );
});

it("no revoca un permiso derivado de un cargo de equipo (ADM-3)", async () => {
  const target = {
    ...grant(grantId, me, "assign", "team-1"),
    source: "area_role",
  };
  const { client, calls } = fakeClient({ permission_grants: [target] }, target);
  m.admin.mockResolvedValue(client);
  await revoke();
  expect(calls.deleted).toBe(0);
  expect(m.redirect).toHaveBeenCalledWith(
    "/personas?view=por-aprobar&error=derivado",
  );
});
it.each([`/personas/${me}`, `/personas/${me}?cuenta=1`])(
  "preserves an authorized ficha return path %s and its success flag",
  async (ret) => {
    const target = grant(grantId, me, "plan");
    const { client, calls } = fakeClient(
      { permission_grants: [target] },
      target,
    );
    m.admin.mockResolvedValue(client);
    await revoke(ret);
    expect(calls.deleted).toBe(1);
    expect(m.admin).toHaveBeenCalledWith(org);
    expect(m.redirect).toHaveBeenCalledWith(
      `${ret}${ret.includes("?") ? "&" : "?"}ok=revocado`,
    );
  },
);
it("rejects an external return path and uses the canonical fallback", async () => {
  const { client, calls } = fakeClient({}, null);
  m.admin.mockResolvedValue(client);
  await revoke("https://example.invalid");
  expect(calls.deleted).toBe(0);
  expect(m.redirect).toHaveBeenCalledWith(
    "/personas?view=por-aprobar&error=revocar",
  );
});
it("un permiso manual sigue pudiéndose revocar", async () => {
  const target = { ...grant(grantId, me, "plan"), source: null };
  const { client, calls } = fakeClient({ permission_grants: [target] }, target);
  m.admin.mockResolvedValue(client);
  await revoke();
  expect(calls.deleted).toBe(1);
});
