import { createElement as h, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

// The dialog is a portal that only exists once opened: the buttons are replaced
// by stubs that print the detail each caller passes.
vi.mock("@/components/confirmations/answer-button", () => {
  const stub = ({
    status,
    value,
    detail,
  }: {
    status?: string;
    value?: string;
    detail?: ReactNode;
  }) => h("div", { "data-answer": status ?? value }, detail);
  return {
    AnswerButton: stub,
    AskButton: stub,
    answerQuestion: () => "¿Confirmás que no podés?",
  };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/confirmation-actions", () => ({
  respondAssignments: vi.fn(),
  setAssignmentNote: vi.fn(),
}));
vi.mock("@/components/submit-button", () => ({ SubmitButton: () => null }));

import { answerDetail } from "@/components/confirmations/answer-detail";
import { AssignmentCard } from "@/components/inicio/assignment-card";
import { GiveUp } from "@/components/inicio/give-up";
import { BlockedConflicts } from "@/components/availability/blocked-conflicts";
import { PersonSheet } from "@/components/meeting/person-sheet";
import { personasSheets } from "@/components/meeting/personas-sheets";
import { MeetingCard } from "@/components/respuestas/confirm-tab";
import { MEETING_POST, type ConfirmationRow } from "@/lib/confirmations/model";
import { postNames } from "@/lib/confirmations/model";
import { ownTurn } from "@/lib/home-turn";

const id = "11111111-1111-4111-8111-111111111111";
const me = "33333333-3333-4333-8333-333333333333";
const row = (over: Partial<ConfirmationRow> = {}): ConfirmationRow => ({
  id: "66666666-6666-4666-8666-666666666666",
  status: "pending",
  respondedAt: null,
  personId: me,
  personName: "Ana Ficticia",
  teamName: "Multimedia",
  roleName: "Cámara",
  activity: MEETING_POST,
  history: [],
  ...over,
});
const meeting = { title: "Culto dominical", date: "2099-01-04", time: "10:00" };
const WHEN = "Dom 4/1 · 10:00 · Cámara";
const answers = (html: string) =>
  [...html.matchAll(/<div data-answer="(\w+)">(.*?)<\/div>/g)].map((m) => ({
    status: m[1],
    detail: m[2],
  }));
const expectAll = (html: string, line: string, count: number) => {
  const found = answers(html);
  expect(found).toHaveLength(count);
  for (const answer of found) {
    expect(answer.detail).toContain("<strong>Culto dominical</strong>");
    expect(answer.detail).toContain(line);
  }
};

it("the title in bold and, below, short day, time and post", () => {
  const html = renderToStaticMarkup(
    h("div", null, answerDetail(meeting, ["Cámara"])),
  );
  expect(html).toBe(
    `<div><p><strong>Culto dominical</strong><br/>${WHEN}</p></div>`,
  );
});
it("omits what is not known", () => {
  const html = renderToStaticMarkup(
    h("div", null, answerDetail({ ...meeting, time: undefined }, [])),
  );
  expect(html).toBe(
    "<div><p><strong>Culto dominical</strong><br/>Dom 4/1</p></div>",
  );
  expect(answerDetail(undefined, [])).toBeUndefined();
});
it("names a post by its role, else its team, else its activity", () => {
  expect(
    postNames([
      row(),
      row({ roleName: "Cámara" }),
      row({ roleName: null }),
      row({ roleName: null, teamName: null, activity: "Mensaje" }),
    ]),
  ).toEqual(["Cámara", "Multimedia", "Mensaje"]);
});
it("Inicio's inline answer carries the posts it answers", () => {
  expect(ownTurn(me, [row()], "waiting").inline?.posts).toEqual(["Cámara"]);
});

const assignment = {
  id,
  title: "Culto dominical",
  startsAt: "2099-01-04T12:00:00Z",
  turnStartsAt: "2099-01-04T13:00:00Z",
  date: "2099-01-04",
  pending: true,
  post: "Cámara · Multimedia",
  status: "pending" as const,
};
const inline = { personId: me, expected: [], posts: ["Cámara"] };

it("Inicio's card: the three answers name meeting, day, turn time and post", () => {
  const html = renderToStaticMarkup(
    h(AssignmentCard, {
      assignment,
      inline: {
        ...inline,
        expected: [{ id, status: "pending" as const, respondedAt: null }],
      },
    }),
  );
  expectAll(html, WHEN, 3);
});
it("«Ya no puedo» without a turn read names them too", () => {
  const html = renderToStaticMarkup(
    h(AssignmentCard, {
      assignment: { ...assignment, status: "confirmed", pending: false },
      inline,
      answered: true,
    }),
  );
  expectAll(html, WHEN, 1);
});
it("«Ya no puedo» lists the post once, in «Dejás»", () => {
  const html = renderToStaticMarkup(
    h(GiveUp, {
      meeting,
      rows: [
        {
          id,
          status: "confirmed",
          respondedAt: null,
          label: "Cámara · Multimedia",
        },
      ],
    }),
  );
  expectAll(html, "Dom 4/1 · 10:00", 1);
  expect(html).toContain("Dejás: Cámara · Multimedia.");
  expect(html).not.toContain("10:00 · Cámara");
});

const card = (own: ConfirmationRow[]) =>
  renderToStaticMarkup(
    h(MeetingCard, {
      meeting: {
        ...meeting,
        meetingId: id,
        own,
        managesOthers: false,
      },
      ownPersonId: me,
      ownName: "Ana Ficticia",
      note: false,
    }),
  );

it("Responder card: every answer of a single turn", () => {
  expectAll(card([row()]), WHEN, 3);
});
it("Responder card with several posts: each form names the post it answers", () => {
  const found = answers(
    card([
      row(),
      row({
        id: "77777777-7777-4777-8777-777777777777",
        roleName: "Sonido",
      }),
    ]),
  ).filter((a) => a.status === "confirmed");
  expect(found.map((a) => a.detail.split("10:00 · ")[1])).toEqual([
    "Cámara</p>",
    "Sonido</p>",
  ]);
});
it("Responder card shows the turn time, «4/1 · 10:00 · Cámara · Multimedia»", () => {
  expect(card([row()])).toContain(
    '<p class="muted">4/1 · 10:00 · Cámara · Multimedia</p>',
  );
});
it("Responder card with several posts keeps its long date and adds the time", () => {
  expect(
    card([row(), row({ id: "77777777-7777-4777-8777-777777777777" })]),
  ).toContain('<p class="muted">4 de enero de 2099 · 10:00</p>');
});

it("blocked days: the time is not read there, so it is left out", () => {
  const html = renderToStaticMarkup(
    h(BlockedConflicts, {
      meetings: [
        {
          meetingId: id,
          title: "Culto dominical",
          date: "2099-01-04",
          own: [row({ status: "confirmed" })],
          managesOthers: false,
        },
      ],
      personId: me,
      failed: false,
    }),
  );
  expectAll(html, "Dom 4/1 · Cámara", 1);
});

const sheet = (known?: typeof meeting) =>
  renderToStaticMarkup(
    h(PersonSheet, {
      meetingId: id,
      meeting: known,
      person: {
        id: me,
        name: "Ana Ficticia",
        places: [
          {
            id: "66666666-6666-4666-8666-666666666666",
            kind: "post",
            title: "Cámara",
            roleName: "Cámara",
            teamName: "Multimedia",
            status: "pending",
            critical: false,
            note: null,
            row: row(),
          },
        ],
      },
      closed: true,
      canReplace: () => undefined,
    }),
  );
it("answering for somebody else names what is known", () => {
  expectAll(sheet(meeting), WHEN, 2);
  const [first] = answers(sheet());
  expect(first.detail).toBe("<p>Cámara</p>");
});
it("the Personas screen hands the meeting to the sheet that answers", () => {
  const sheets = personasSheets({
    id,
    board: null,
    people: [
      {
        id: me,
        name: "Ana Ficticia",
        places: [
          {
            id: "66666666-6666-4666-8666-666666666666",
            kind: "post",
            title: "Cámara",
            roleName: "Cámara",
            teamName: "Multimedia",
            status: "pending",
            critical: false,
            note: null,
            row: row(),
          },
        ],
      },
    ],
    published: true,
    coordination: new Map(),
    meeting,
  });
  expectAll(
    renderToStaticMarkup(h("div", null, sheets[`persona:${me}`].body)),
    WHEN,
    2,
  );
});
