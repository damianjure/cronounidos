import { beforeEach, expect, it, vi } from "vitest";
const { rpc, requireAccess, revalidatePath } = vi.hoisted(() => ({
  rpc: vi.fn(),
  requireAccess: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess }));
vi.mock("next/cache", () => ({ revalidatePath }));
import { submitFeedbackInline } from "@/app/(interno)/feedback/actions";
const form = () => {
  const f = new FormData();
  f.set("requestId", "90000000-0000-4000-8000-000000000001");
  f.set("category", "all_good");
  f.set("comment", "Comentario ficticio");
  return f;
};
beforeEach(() => {
  vi.clearAllMocks();
  requireAccess.mockResolvedValue({ state: "approved", client: { rpc } });
});
it("preserves recoverable validation and provider failure results without redirects", async () => {
  const f = form();
  f.set("category", "bad");
  expect((await submitFeedbackInline({ message: "" }, f)).ok).not.toBe(true);
  expect(rpc).not.toHaveBeenCalled();
  rpc.mockRejectedValue(new Error("transport"));
  expect(
    (await submitFeedbackInline({ message: "" }, form())).message,
  ).toContain("Tu borrador sigue acá");
  expect(revalidatePath).not.toHaveBeenCalled();
});
it("checks session and revalidates only confirmed success", async () => {
  requireAccess.mockResolvedValueOnce({ state: "pending" });
  expect((await submitFeedbackInline({ message: "" }, form())).ok).not.toBe(
    true,
  );
  rpc.mockResolvedValue({ error: null });
  expect((await submitFeedbackInline({ message: "" }, form())).ok).toBe(true);
  expect(revalidatePath.mock.calls).toEqual([
    ["/respuestas"],
    ["/feedback/admin"],
    ["/inicio"],
  ]);
});

// V2 E20 T2: con menciones se usa la firma nueva; sin ellas, la de siempre.
it("envía las menciones marcadas y no las inventa", async () => {
  rpc.mockResolvedValue({ error: null });
  await submitFeedbackInline({ message: "" }, form());
  expect(rpc).toHaveBeenLastCalledWith("submit_meeting_feedback", {
    p_request: "90000000-0000-4000-8000-000000000001",
    p_category: "all_good",
    p_comment: "Comentario ficticio",
  });
  const f = form();
  f.append("mention", "team:90000000-0000-4000-8000-0000000000aa");
  await submitFeedbackInline({ message: "" }, f);
  expect(rpc).toHaveBeenLastCalledWith("submit_meeting_feedback", {
    p_request: "90000000-0000-4000-8000-000000000001",
    p_category: "all_good",
    p_comment: "Comentario ficticio",
    p_mentions: [{ kind: "team", id: "90000000-0000-4000-8000-0000000000aa" }],
  });
});
