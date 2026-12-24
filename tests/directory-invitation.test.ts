import { beforeEach, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
const { adminClient, invite } = vi.hoisted(() => ({
  adminClient: vi.fn(),
  invite: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ adminClient }));
import { sendDirectoryInvitation } from "@/lib/directory-invitation";
const requestId = "90000000-0000-4000-8000-000000000001";
const org = "90000000-0000-4000-8000-000000000002";
const person = "90000000-0000-4000-8000-000000000003";
const attempt = "90000000-0000-4000-8000-000000000004";
function fixture(status = "draft", user_id: string | null = null) {
  const rpc = vi.fn(),
    personResult = {
      data: { first_name: "Ana", last_name: "Demo" },
      error: null,
    };
  const from = vi.fn((table: string) => {
    const result =
      table === "people"
        ? personResult
        : {
            data: {
              status,
              user_id,
              person_id: person,
              email: "demo@example.invalid",
              requested_role: "editor",
              team_id: null,
            },
            error: null,
          };
    const chain = {
      select: () => chain,
      eq: () => chain,
      single: async () => result,
      maybeSingle: async () => result,
    };
    return chain;
  });
  const auth = {
    getUser: async () => ({
      data: { user: { id: "90000000-0000-4000-8000-000000000009" } },
    }),
  };
  return {
    client: { from, rpc, auth } as unknown as SupabaseClient,
    rpc,
    personResult,
  };
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("APP_URL", "http://127.0.0.1:3101");
  adminClient.mockReturnValue({
    auth: { admin: { inviteUserByEmail: invite } },
  });
});
it("pending or unknown-review never resends and known identity recovers membership only", async () => {
  for (const status of ["pending", "needs_review"]) {
    const f = fixture(status);
    await sendDirectoryInvitation(f.client, org, requestId);
    expect(invite).not.toHaveBeenCalled();
  }
  const f = fixture("needs_review", person);
  f.rpc.mockResolvedValue({ error: null });
  expect((await sendDirectoryInvitation(f.client, org, requestId)).ok).toBe(
    true,
  );
  expect(f.rpc).toHaveBeenCalledWith("resume_directory_membership", {
    p_org: org,
    p_request: requestId,
  });
  expect(invite).not.toHaveBeenCalled();
});
it("claims exactly once and preserves known user after membership failure", async () => {
  const f = fixture();
  f.rpc.mockImplementation(
    async (name: string, args?: { p_registered?: boolean }) =>
      name === "claim_directory_invitation"
        ? {
            data: {
              ready: true,
              status: "sending",
              attemptId: attempt,
              email: "demo@example.invalid",
              personId: person,
            },
            error: null,
          }
        : name === "finish_directory_invitation" && args?.p_registered
          ? { error: { message: "membership" } }
          : { data: true, error: null },
  );
  invite.mockResolvedValue({ data: { user: { id: person } }, error: null });
  const result = await sendDirectoryInvitation(f.client, org, requestId);
  expect(result.ok).not.toBe(true);
  expect(invite).toHaveBeenCalledTimes(1);
  expect(f.rpc).toHaveBeenCalledWith("finish_directory_invitation", {
    p_org: org,
    p_request: requestId,
    p_attempt: attempt,
    p_user: person,
    p_registered: false,
  });
});
it("the account is registered by finishing, so whoever may manage the invitation can send it", async () => {
  const f = fixture();
  f.rpc.mockImplementation(async (name: string) =>
    name === "claim_directory_invitation"
      ? {
          data: {
            ready: true,
            status: "sending",
            attemptId: attempt,
            email: "demo@example.invalid",
            personId: person,
          },
          error: null,
        }
      : { data: true, error: null },
  );
  invite.mockResolvedValue({ data: { user: { id: person } }, error: null });
  expect((await sendDirectoryInvitation(f.client, org, requestId)).ok).toBe(
    true,
  );
  expect(f.rpc).toHaveBeenCalledWith(
    "finish_directory_invitation",
    expect.objectContaining({ p_user: person, p_registered: true }),
  );
  expect(f.rpc).not.toHaveBeenCalledWith(
    "register_invited_member",
    expect.anything(),
  );
});
it("an email that already has an account attaches the invitation to it and sends no sign-up email", async () => {
  const f = fixture();
  f.rpc.mockImplementation(async (name: string) =>
    name === "claim_directory_invitation"
      ? {
          data: {
            ready: true,
            status: "sending",
            attemptId: attempt,
            email: "demo@example.invalid",
            personId: person,
          },
          error: null,
        }
      : { data: true, error: null },
  );
  const lookup = vi.fn().mockResolvedValue({ data: person, error: null });
  adminClient.mockReturnValue({
    auth: { admin: { inviteUserByEmail: invite } },
    rpc: lookup,
  });
  invite.mockResolvedValue({
    data: { user: null },
    error: { code: "email_exists", status: 422, message: "registered" },
  });
  const result = await sendDirectoryInvitation(f.client, org, requestId);
  expect(result.ok).toBe(true);
  expect(result.message).toMatch(/ya tiene cuenta/i);
  expect(result.existingAccount).toBe(true);
  expect(lookup).toHaveBeenCalledWith("auth_user_id_by_email", {
    p_email: "demo@example.invalid",
  });
  expect(f.rpc).toHaveBeenCalledWith(
    "finish_directory_invitation",
    expect.objectContaining({ p_user: person, p_registered: true }),
  );
  // A provider error that is not «already registered» stays uncertain.
  const g = fixture();
  g.rpc.mockImplementation(f.rpc.getMockImplementation()!);
  invite.mockResolvedValue({
    data: { user: null },
    error: { code: "unexpected_failure", status: 500, message: "boom" },
  });
  lookup.mockClear();
  const failed = await sendDirectoryInvitation(g.client, org, requestId);
  expect(failed.ok).not.toBe(true);
  expect(lookup).not.toHaveBeenCalled();
});
it("unavailable person never claims; timeout is recorded uncertain without retry", async () => {
  const f = fixture();
  f.personResult.error = {} as never;
  await sendDirectoryInvitation(f.client, org, requestId);
  expect(f.rpc).not.toHaveBeenCalled();
  expect(invite).not.toHaveBeenCalled();
  const g = fixture();
  g.rpc.mockImplementation(async (name: string) =>
    name === "claim_directory_invitation"
      ? {
          data: {
            ready: true,
            status: "sending",
            attemptId: attempt,
            email: "demo@example.invalid",
            personId: person,
          },
          error: null,
        }
      : { data: true, error: null },
  );
  invite.mockRejectedValue(new Error("transport"));
  await sendDirectoryInvitation(g.client, org, requestId);
  expect(invite).toHaveBeenCalledTimes(1);
  expect(g.rpc).toHaveBeenCalledWith(
    "finish_directory_invitation",
    expect.objectContaining({ p_user: null, p_registered: false }),
  );
});
it("the invitation carries who invites, the role and what it allows, and a failed read of that never blocks it", async () => {
  const f = fixture();
  f.rpc.mockImplementation(async (name: string) =>
    name === "claim_directory_invitation"
      ? {
          data: {
            ready: true,
            status: "sending",
            attemptId: attempt,
            email: "demo@example.invalid",
            personId: person,
          },
          error: null,
        }
      : { data: true, error: null },
  );
  invite.mockResolvedValue({ data: { user: { id: person } }, error: null });
  await sendDirectoryInvitation(f.client, org, requestId);
  const options = invite.mock.calls[0][1];
  expect(options.data).toMatchObject({
    display_name: "Ana Demo",
    role_label: "Editor de cronogramas",
  });
  expect(options.data.perm_1).toBeDefined();
  // A client that cannot even read who is inviting still invites.
  invite.mockClear();
  const broken = fixture();
  (broken.client as unknown as { auth: unknown }).auth = {
    getUser: async () => {
      throw new Error("down");
    },
  };
  broken.rpc.mockImplementation(f.rpc.getMockImplementation()!);
  await sendDirectoryInvitation(broken.client, org, requestId);
  expect(invite).toHaveBeenCalledTimes(1);
  expect(invite.mock.calls[0][1].data.role_label).toBe("Editor de cronogramas");
});
