import { it, expect, vi, beforeEach } from "vitest";
const { access } = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": "Mozilla/5.0 (iPhone)" }),
}));
import {
  answerLiveHandover,
  controlLive,
} from "@/app/(interno)/en-vivo/[id]/actions";

const meetingId = "11111111-1111-4111-8111-111111111111";
let rpc: ReturnType<typeof vi.fn>;
const answer = (name: string, data: unknown) =>
  rpc.mockImplementation(async (fn: string) =>
    fn === name ? { data, error: null } : { error: null },
  );
beforeEach(() => {
  rpc = vi.fn();
  access.mockResolvedValue({
    state: "approved",
    orgId: "org-1",
    client: { rpc },
  });
});

// A change whose answer cannot be read is not reported as done: the console
// would show control the database may have refused.
it("claim_live_control with an unreadable answer is not a success", async () => {
  answer("claim_live_control", { unexpected: true });
  const result = await controlLive(meetingId, "take", null);
  expect(result).toMatchObject({ ok: false });
  expect(result.ok || result.message).toMatch(/Sincronizá/);
});

it("accept_live_offer with an unreadable answer is not a success", async () => {
  answer("accept_live_offer", null);
  const result = await controlLive(meetingId, "accept");
  expect(result).toMatchObject({ ok: false });
});

it("handover answer unreadable is not a success", async () => {
  answer("accept_live_handover", "???");
  const result = await answerLiveHandover(meetingId, "accept");
  expect(result).toMatchObject({ ok: false });
});

it("readable answers keep working (previous behavior)", async () => {
  answer("claim_live_control", { ok: true });
  await expect(controlLive(meetingId, "take", null)).resolves.toEqual({
    ok: true,
  });
  answer("claim_live_control", { ok: false, reason: "already_taken" });
  await expect(controlLive(meetingId, "take", null)).resolves.toMatchObject({
    ok: false,
    alreadyTaken: true,
  });
  answer("accept_live_handover", { ok: true });
  await expect(answerLiveHandover(meetingId, "accept")).resolves.toEqual({
    ok: true,
  });
  // take/release do not return a payload: no parsing, still ok.
  answer("take_live_control", null);
  await expect(controlLive(meetingId, "take")).resolves.toEqual({ ok: true });
});
