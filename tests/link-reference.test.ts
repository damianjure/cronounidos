import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/directory-invitation", () => ({
  sendDirectoryInvitation: vi.fn(),
}));
import { createTeamLink } from "@/app/(interno)/mi-area/invitaciones-actions";
import { referenceFromForm } from "@/lib/invitations";

const T = "22222222-2222-4222-8222-222222222222";
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_URL", "https://x.invalid");
  m.rpc.mockResolvedValue({ data: { token: "t".repeat(64) }, error: null });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org-1",
    client: { rpc: m.rpc },
  });
});
it("trims the reference, none when blank, never more than 80 characters", () => {
  expect(referenceFromForm(form({ reference: "  Pablo del coro " }))).toBe(
    "Pablo del coro",
  );
  expect(referenceFromForm(form({ reference: "  " }))).toBeNull();
  expect(referenceFromForm(form({}))).toBeNull();
  expect(referenceFromForm(form({ reference: "x".repeat(200) }))).toHaveLength(
    80,
  );
});
it("sends the reference when creating the link", async () => {
  await createTeamLink({ message: "" }, form({ team: T, reference: "Pablo" }));
  expect(m.rpc).toHaveBeenCalledWith("create_member_link", {
    p_org: "org-1",
    p_team: T,
    p_reference: "Pablo",
  });
});
