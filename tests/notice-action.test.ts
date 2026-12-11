import { beforeEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { prerender } from "react-dom/static";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  markAll: vi.fn(),
  redirect: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
import { markAllNoticesRead } from "@/app/(interno)/avisos/actions";
import { respondAssignments } from "@/lib/confirmation-actions";
import { NoticeInbox } from "@/components/notice-inbox";
import { ConfirmTab } from "@/components/respuestas/confirm-tab";
// Assignments are answered in the Avisos card («Responder en Avisos»); the
// notice list itself only marks notices read.
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      from: () => ({
        update: (values: unknown) => ({
          is: (column: string, value: null) => m.markAll(values, column, value),
        }),
      }),
    },
  });
  m.markAll.mockResolvedValue({ error: null });
});
it("marks the originating notice read after answering through its link", async () => {
  const noticeId = "10000000-0000-4000-8000-000000000001";
  const meeting = "20000000-0000-4000-8000-000000000001";
  const person = "30000000-0000-4000-8000-000000000001";
  const assignment = "40000000-0000-4000-8000-000000000001";
  let readAt: string | null = null;
  let status = "pending";
  const { prelude } = await prerender(
    createElement(NoticeInbox, {
      items: [
        {
          notice: {
            id: noticeId,
            kind: "assigned",
            assignment_id: assignment,
            meeting_id: meeting,
            payload_json: { title: "Reunión", date: "2029-12-02" },
            created_at: "2026-12-01T12:00:00Z",
            read_at: readAt,
          },
          current: "pending",
          newest: true,
          lane: "decide",
        },
      ],
      filter: "todos",
      unread: 1,
      userId: person,
      candidates: new Map(),
      pending: new Map(),
    }),
  );
  const html = await new Response(prelude).text();
  expect(html).toContain(
    `/respuestas?tab=confirmar&amp;meeting=${meeting}&amp;notice=${noticeId}#respuesta-${meeting}`,
  );
  m.redirect.mockImplementation(() => {
    throw new Error("NEXT_REDIRECT");
  });
  m.access.mockResolvedValue({
    state: "approved",
    user: { id: person },
    client: {
      rpc: async () => {
        status = "confirmed";
        return { error: null };
      },
      from: () => ({
        update: (values: { read_at: string }) => {
          const filters: Record<string, unknown> = {};
          const query = {
            eq: (column: string, value: unknown) => {
              filters[column] = value;
              return query;
            },
            in: (column: string, value: unknown) => {
              filters[column] = value;
              return query;
            },
            select: async () => {
              if (
                filters.id === noticeId &&
                filters.meeting_id === meeting &&
                filters.user_id === person &&
                (filters.assignment_id as string[]).includes(assignment) &&
                (filters.kind as string[]).includes("assigned")
              )
                readAt = values.read_at;
              return { error: null, data: readAt ? [{ id: noticeId }] : [] };
            },
          };
          return query;
        },
      }),
    },
  });
  const form = new FormData();
  form.set("meetingId", meeting);
  form.set("personId", person);
  form.set("status", "confirmed");
  form.set("volver", "respuestas");
  form.set("noticeId", noticeId);
  form.set(
    "expected",
    JSON.stringify([{ id: assignment, status: "pending", respondedAt: null }]),
  );
  await expect(respondAssignments(form)).rejects.toThrow("NEXT_REDIRECT");
  expect(status).toBe("confirmed");
  expect(readAt).not.toBeNull();
});

it("carries the notice into the matching meeting response forms only", async () => {
  const notice = "10000000-0000-4000-8000-000000000001";
  const person = "30000000-0000-4000-8000-000000000001";
  const meeting = "20000000-0000-4000-8000-000000000001";
  const other = "20000000-0000-4000-8000-000000000002";
  const row = {
    id: "40000000-0000-4000-8000-000000000001",
    status: "pending" as const,
    respondedAt: null,
    personId: person,
    personName: "Ejemplo",
    teamName: null,
    roleName: null,
    activity: "Puesto de la reunión",
    history: [],
  };
  const { prelude } = await prerender(
    createElement(ConfirmTab, {
      meetings: [meeting, other].map((meetingId) => ({
        meetingId,
        title: meetingId,
        date: "2029-12-02",
        own: [row],
        managesOthers: false,
      })),
      proposals: [],
      ownPersonId: person,
      ownName: "Ejemplo",
      failed: false,
      noticeId: notice,
      noticeMeetingId: meeting,
    }),
  );
  const html = await new Response(prelude).text();
  const cards = html.split('id="respuesta-');
  expect(cards).toHaveLength(3);
  expect(cards[1]).toContain(`name="noticeId" value="${notice}"`);
  expect(cards[2]).not.toContain('name="noticeId"');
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

it("reports a failed mark-all instead of silently returning as if it worked", async () => {
  m.markAll.mockResolvedValue({ error: { code: "network" } });
  await markAllNoticesRead();
  expect(m.redirect).toHaveBeenLastCalledWith("/avisos?error=lectura");
});
