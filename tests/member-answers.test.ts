import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";

// Tanda 4 del plan de gestión de personas: el integrante responde como quiere.
const ME = "11111111-1111-4111-8111-111111111111";
const ASG = "22222222-2222-4222-8222-222222222222";
const MEETING = "33333333-3333-4333-8333-333333333333";
const notice = {
  id: "44444444-4444-4444-8444-444444444444",
  kind: "assigned",
  assignment_id: ASG,
  meeting_id: MEETING,
  payload_json: { title: "Culto", date: "2099-01-04", role: "Guitarra" },
  created_at: "2099-01-01T12:00:00+00:00",
  read_at: null,
};

vi.mock("@/app/(interno)/avisos/actions", () => ({
  cancelSwapFromNotice: vi.fn(),
  decideSwapFromNotice: vi.fn(),
  markAllNoticesRead: vi.fn(),
  requestSwapFromNotice: vi.fn(),
}));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});

import { SwapCard } from "@/components/bandeja/cambio";
import { answerQuestion } from "@/components/confirmations/answer-button";
import {
  PersonActions,
  ResponseForm,
} from "@/components/confirmations/response-forms";
import { AssignmentCard } from "@/components/inicio/assignment-card";
import { assignmentNoticeList, noticeText } from "@/lib/notifications/model";

const row = (status: "pending" | "confirmed" | "unsure") => ({
  id: ASG,
  status,
  respondedAt: null,
  personId: ME,
  personName: "Ana Ficticia",
  teamName: "Música",
  roleName: "Guitarra",
  activity: "Puesto de la reunión",
  history: [],
});
const forms = (status: "pending" | "unsure", compact: boolean) => {
  const props = { meetingId: MEETING, compact };
  return [
    renderToStaticMarkup(
      h(ResponseForm, { ...props, personId: ME, rows: [row(status)] }),
    ),
    renderToStaticMarkup(
      h(PersonActions, {
        ...props,
        person: { personId: ME, name: "Ana Ficticia", rows: [row(status)] },
        showAll: false,
        hideOverflow: true,
      }),
    ),
  ];
};

it("1. «Aún no lo sé» is a third answer on one's own pending turn only", () => {
  expect(answerQuestion("unsure")).toBe("¿Confirmás que todavía no sabés?");
  for (const html of forms("pending", true))
    expect(html).toContain(">Aún no lo sé</button>");
  // Already said, or answering for somebody else: not offered.
  for (const html of [...forms("unsure", true), ...forms("pending", false)])
    expect(html).not.toContain(">Aún no lo sé</button>");
});

const assignment = {
  id: MEETING,
  title: "Culto",
  startsAt: "2099-01-04T13:00:00Z",
  date: "2099-01-04",
  pending: false,
  post: "Guitarra · Música",
  status: "confirmed" as const,
};
const inline = {
  personId: ME,
  expected: [{ id: ASG, status: "confirmed" as const, respondedAt: null }],
};

it("2. a confirmed turn offers «Ya no puedo», in Inicio and in the meeting", () => {
  for (const volver of ["inicio", "aqui"] as const) {
    const html = renderToStaticMarkup(
      h(AssignmentCard, { assignment, inline, volver, answered: true }),
    );
    expect(html).toContain(">Ya no puedo</button>");
    expect(html).toContain(`name="volver" value="${volver}"`);
    expect(html).not.toContain(">Confirmar</button>");
  }
});

it("3. after «No puedo» nobody is offered to propose a replacement: the leader picks it", async () => {
  // Off in this version. The Bandeja has no such button, and the swap card it
  // does have is for who decides, with its two answers.
  const [swap] = assignmentNoticeList.parse([
    { ...notice, kind: "planner_swap_request" },
  ]);
  const html = renderToStaticMarkup(
    h(SwapCard, { swap: { notice: swap, date: "2099-01-04" } }),
  );
  expect(html).not.toContain("Proponer reemplazo");
  expect(html).toContain(">Aprobar cambio<");
  expect(html).toContain(">Rechazar<");
});
// «Cancelar pedido» (4. a pending swap request can be cancelled by whoever
// asked) went with the Avisos page: member swap proposals are off, so nobody
// can ask; cancelSwapFromNotice stays covered by swap-action.test.ts.

it("5. whoever asked for the change reads that it was approved", () => {
  const [approved] = assignmentNoticeList.parse([
    {
      ...notice,
      kind: "swap_approved",
      payload_json: { ...notice.payload_json, proposedPerson: "Beto Ficticio" },
    },
  ]);
  const text = noticeText(approved);
  expect(text.title).toBe("Coordinación aprobó tu pedido de cambio");
  expect(text.detail).toContain("Va Beto Ficticio");
});
