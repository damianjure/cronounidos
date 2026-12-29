import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

// Who only takes part in an activity (the preacher in «Mensaje») has no team
// and no post: the card names the activity once, not a missing post.
vi.mock("server-only", () => ({}));
vi.mock("@/components/confirmations/response-forms", () => ({
  PersonActions: () => null,
  ResponseForm: () => null,
}));
vi.mock("@/lib/confirmation-actions", () => ({
  answerLiveReplacement: vi.fn(),
}));
import { MeetingCard } from "../src/components/respuestas/confirm-tab";

const id = (n: number) =>
  `63000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const draw = (over: Record<string, unknown>) =>
  renderToStaticMarkup(
    createElement(MeetingCard, {
      meeting: {
        meetingId: id(1),
        title: "Culto",
        date: "2099-02-07",
        managesOthers: false,
        own: [
          {
            id: id(2),
            personId: id(3),
            personName: "Ricardo Ficticio",
            activity: "Mensaje",
            teamName: null,
            roleName: null,
            status: "pending",
            respondedAt: null,
            note: null,
            history: [],
            ...over,
          },
        ],
      } as never,
      ownPersonId: id(3),
      ownName: "Ricardo Ficticio",
      note: false,
    }),
  );

it("names the activity once when there is no team nor post", () => {
  const html = draw({});
  expect(html).toContain('<p class="muted">Sáb 07/02 · Mensaje</p>');
  expect(html.match(/Mensaje/g)).toHaveLength(1);
  expect(html).not.toContain("Sin equipo ni puesto");
});

it("keeps team, post and activity for who has a post", () => {
  const html = draw({ teamName: "Música", roleName: "Guitarra" });
  expect(html).toContain('<p class="muted">Sáb 07/02 · Guitarra · Música</p>');
  expect(html).toContain(">Mensaje</p>");
});
