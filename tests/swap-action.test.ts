import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  notice: vi.fn(),
  pending: vi.fn(),
  redirect: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
import { decideSwapFromNotice } from "@/app/(interno)/avisos/actions";
const notice = "00000000-0000-4000-8000-000000000001",
  assignment = "00000000-0000-4000-8000-000000000002",
  meeting = "00000000-0000-4000-8000-000000000003",
  request = "00000000-0000-4000-8000-000000000005";
function form(values: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    client: {
      rpc: m.rpc,
      from: (table: string) =>
        table === "assignment_notifications"
          ? { select: () => ({ eq: () => ({ maybeSingle: m.notice }) }) }
          : {
              select: () => ({
                eq: () => ({ eq: () => ({ maybeSingle: m.pending }) }),
              }),
            },
    },
  });
  m.rpc.mockResolvedValue({ data: request, error: null });
});
it("planning decides the pending request behind its notice", async () => {
  m.notice.mockResolvedValue({
    data: {
      id: notice,
      kind: "planner_swap_request",
      assignment_id: assignment,
      meeting_id: meeting,
    },
    error: null,
  });
  m.pending.mockResolvedValue({ data: { id: request }, error: null });
  m.rpc.mockResolvedValue({ data: null, error: null });
  await decideSwapFromNotice(form({ noticeId: notice, decision: "approve" }));
  expect(m.rpc).toHaveBeenCalledWith("decide_swap", {
    p_request: request,
    p_approve: true,
  });
  expect(m.redirect).toHaveBeenLastCalledWith(
    "/bandeja?tab=responder&ok=aprobado",
  );
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "CU101", message: "Person unavailable" },
  });
  await decideSwapFromNotice(form({ noticeId: notice, decision: "approve" }));
  expect(m.redirect).toHaveBeenLastCalledWith(
    "/bandeja?tab=responder&error=disponibilidad",
  );
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "CU101", message: "texto reescrito" },
  });
  await decideSwapFromNotice(form({ noticeId: notice, decision: "approve" }));
  expect(m.redirect).toHaveBeenLastCalledWith(
    "/bandeja?tab=responder&error=disponibilidad",
  );
  m.pending.mockResolvedValue({ data: null, error: null });
  await decideSwapFromNotice(form({ noticeId: notice, decision: "reject" }));
  expect(m.redirect).toHaveBeenLastCalledWith(
    "/bandeja?tab=responder&error=resuelto",
  );
});
it("a forbidden decision says the team's Responsable decides it", async () => {
  m.notice.mockResolvedValue({
    data: {
      id: notice,
      kind: "planner_swap_request",
      assignment_id: assignment,
      meeting_id: meeting,
    },
    error: null,
  });
  m.pending.mockResolvedValue({ data: { id: request }, error: null });
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  await decideSwapFromNotice(form({ noticeId: notice, decision: "approve" }));
  expect(m.redirect).toHaveBeenLastCalledWith(
    "/bandeja?tab=responder&error=decide",
  );
});
