import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  notice: vi.fn(),
  markOne: vi.fn(),
  markAll: vi.fn(),
  redirect: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
import {
  markAllNoticesRead,
  respondFromNotice,
} from "@/app/(interno)/avisos/actions";
const noticeId = "00000000-0000-4000-8000-000000000001",
  assignment = "00000000-0000-4000-8000-000000000002",
  meeting = "00000000-0000-4000-8000-000000000003",
  person = "00000000-0000-4000-8000-000000000004";
const row = {
  id: assignment,
  status: "pending",
  respondedAt: null,
  personId: person,
  personName: "Ana Ficticia",
  teamName: "Media",
  roleName: "Operador de stream",
  activity: "Puesto de la reunión",
  history: [],
};
function form(status = "confirmed", id = noticeId, reason?: string) {
  const f = new FormData();
  f.set("noticeId", id);
  f.set("status", status);
  if (reason) f.set("reason", reason);
  return f;
}
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      rpc: m.rpc,
      from: () => ({
        select: () => ({ eq: () => ({ maybeSingle: m.notice }) }),
        update: (values: unknown) => ({
          eq: (column: string, value: string) =>
            m.markOne(values, column, value),
          is: (column: string, value: null) => m.markAll(values, column, value),
        }),
      }),
    },
  });
  m.notice.mockResolvedValue({
    data: {
      id: noticeId,
      kind: "assigned",
      assignment_id: assignment,
      meeting_id: meeting,
    },
    error: null,
  });
  m.rpc.mockImplementation(async (name: string) =>
    name === "get_meeting_confirmations"
      ? {
          data: {
            meetingId: meeting,
            title: "R",
            date: "2099-10-25",
            assignments: [row],
          },
          error: null,
        }
      : { data: null, error: null },
  );
  m.markOne.mockResolvedValue({ error: null });
  m.markAll.mockResolvedValue({ error: null });
});
it("rejects invalid input before reading anything", async () => {
  await respondFromNotice(form("maybe"));
  await respondFromNotice(form("confirmed", "not-a-uuid"));
  expect(m.notice).not.toHaveBeenCalled();
  expect(m.redirect).toHaveBeenCalledWith("/avisos?error=datos");
});
it("declining with a reason over 300 characters is refused before touching anything", async () => {
  await respondFromNotice(form("unavailable", noticeId, "x".repeat(301)));
  expect(m.notice).not.toHaveBeenCalled();
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.redirect).toHaveBeenLastCalledWith("/avisos?error=motivo");
});
it("declining without a reason goes through with no reason", async () => {
  await respondFromNotice(form("unavailable"));
  expect(m.rpc).toHaveBeenCalledWith(
    "respond_assignments",
    expect.objectContaining({ p_status: "unavailable", p_reason: undefined }),
  );
});
it("answers the noticed assignment with its current version and marks the notice read", async () => {
  await respondFromNotice(form("unavailable", noticeId, "Viajo ese día"));
  expect(m.rpc).toHaveBeenCalledWith("respond_assignments", {
    p_meeting: meeting,
    p_person: person,
    p_status: "unavailable",
    p_expected: [{ id: assignment, status: "pending", respondedAt: null }],
    p_reason: "Viajo ese día",
  });
  expect(m.markOne).toHaveBeenCalledWith(
    { read_at: expect.any(String) },
    "id",
    noticeId,
  );
  expect(m.redirect).toHaveBeenLastCalledWith("/avisos?ok=unavailable");
});
it("answering from «Todos» comes back to «Todos»", async () => {
  const data = form();
  data.set("ver", "todos");
  await respondFromNotice(data);
  expect(m.redirect).toHaveBeenLastCalledWith("/avisos?ver=todos&ok=confirmed");
});
it("a notice the user cannot see, or one that cannot be answered, changes nothing", async () => {
  m.notice.mockResolvedValue({ data: null, error: null });
  await respondFromNotice(form());
  m.notice.mockResolvedValue({
    data: {
      id: noticeId,
      kind: "removed",
      assignment_id: assignment,
      meeting_id: meeting,
    },
    error: null,
  });
  await respondFromNotice(form());
  expect(m.rpc).not.toHaveBeenCalledWith(
    "respond_assignments",
    expect.anything(),
  );
  expect(m.redirect).toHaveBeenCalledWith("/avisos?error=datos");
});
it("an assignment no longer current is reported instead of answered", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "get_meeting_confirmations"
      ? {
          data: {
            meetingId: meeting,
            title: "R",
            date: "2099-10-25",
            assignments: [],
          },
          error: null,
        }
      : { data: null, error: null },
  );
  await respondFromNotice(form());
  expect(m.rpc).not.toHaveBeenCalledWith(
    "respond_assignments",
    expect.anything(),
  );
  expect(m.redirect).toHaveBeenLastCalledWith("/avisos?error=vigente");
});
it("a concurrent change is reported as a conflict, without marking the notice", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "get_meeting_confirmations"
      ? {
          data: {
            meetingId: meeting,
            title: "R",
            date: "2099-10-25",
            assignments: [row],
          },
          error: null,
        }
      : { data: null, error: { message: "Confirmation conflict" } },
  );
  await respondFromNotice(form());
  expect(m.markOne).not.toHaveBeenCalled();
  expect(m.redirect).toHaveBeenLastCalledWith("/avisos?error=conflicto");
});
it("marks every unread notice as read", async () => {
  await markAllNoticesRead();
  expect(m.markAll).toHaveBeenCalledWith(
    { read_at: expect.any(String) },
    "read_at",
    null,
  );
  // F6-01: the page confirms it, instead of the list just changing silently.
  expect(m.redirect).toHaveBeenLastCalledWith("/avisos?ok=leidos");
});

it("keeps a saved answer but reports that marking its notice failed", async () => {
  m.markOne.mockResolvedValue({ error: { code: "42501" } });
  await respondFromNotice(form());
  expect(
    m.rpc.mock.calls.filter(([name]) => name === "respond_assignments"),
  ).toHaveLength(1);
  expect(m.redirect).toHaveBeenLastCalledWith(
    "/avisos?ok=confirmed&error=lectura-parcial",
  );
});
it("reports a failed mark-all instead of silently returning as if it worked", async () => {
  m.markAll.mockResolvedValue({ error: { code: "network" } });
  await markAllNoticesRead();
  expect(m.redirect).toHaveBeenLastCalledWith("/avisos?error=lectura");
});
it("also reports a transport exception after the answer was saved", async () => {
  m.markOne.mockRejectedValue(new Error("network"));
  await respondFromNotice(form());
  expect(
    m.rpc.mock.calls.filter(([name]) => name === "respond_assignments"),
  ).toHaveLength(1);
  expect(m.redirect).toHaveBeenLastCalledWith(
    "/avisos?ok=confirmed&error=lectura-parcial",
  );
});
