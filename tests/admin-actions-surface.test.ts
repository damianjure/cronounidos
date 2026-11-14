import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/lib/account-provisioning", () => ({ provisionAccount: vi.fn() }));

describe("administration server actions", () => {
  it("no longer exposes provisionUser (accounts are invited from Personas)", async () => {
    const actions = await import("@/app/(interno)/administracion/actions");
    expect("provisionUser" in actions).toBe(false);
  });

  it("keeps the other administration actions", async () => {
    const actions = await import("@/app/(interno)/administracion/actions");
    for (const name of [
      "approveMember",
      "linkPerson",
      "suspendMember",
      "grantPermission",
      "revokePermission",
    ])
      expect(typeof (actions as Record<string, unknown>)[name]).toBe(
        "function",
      );
  });
});
