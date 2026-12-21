import { createElement as h, isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/confirmation-actions", () => ({ respondAssignments: vi.fn() }));
vi.mock("@/lib/own-answer", () => ({ loadOwnRows: vi.fn() }));
import { AssignmentCard } from "@/components/inicio/assignment-card";
import { GiveUpChoice } from "@/components/inicio/give-up";
import { MEETING_POST, type ConfirmationRow } from "@/lib/confirmations/model";
import { ownTurn } from "@/lib/home-turn";

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (
  n: number,
  activity: string,
  status: ConfirmationRow["status"] = "confirmed",
): ConfirmationRow => ({
  id: id(n),
  status,
  respondedAt: "2026-12-20T12:00:00Z",
  personId: id(9),
  personName: "Ana Prueba",
  teamName: "Sonido",
  roleName: "Monitores",
  activity,
  history: [],
});
const card = (rows: ConfirmationRow[]) => {
  const turn = ownTurn(id(9), rows, "confirmed");
  return renderToStaticMarkup(
    h(AssignmentCard, {
      assignment: {
        id: id(8),
        title: "Culto",
        startsAt: "2099-01-04T13:00:00Z",
        date: "2099-01-04",
        pending: false,
        status: "confirmed",
      } as never,
      inline: turn.inline,
      turn,
      answered: true,
    }),
  );
};
const sent = (html: string) =>
  JSON.parse(
    /name="expected" value="([^"]*)"/.exec(html)![1].replaceAll("&quot;", '"'),
  ).map((r: { id: string }) => r.id);

it("offers the post and the activities confirmed here, never the rest", () => {
  const { giveUp } = ownTurn(
    id(9),
    [
      row(1, MEETING_POST),
      row(2, "Prueba de sonido"),
      row(3, "Cierre", "unavailable"),
      row(4, "Ofrenda", "pending"),
    ],
    "confirmed",
  );
  expect(giveUp!.rows.map((r) => r.label)).toEqual([
    "Monitores · Sonido",
    "Monitores · Sonido · Prueba de sonido",
  ]);
});

it("begins with everything ticked: untouched, it lets all go", () => {
  expect(sent(card([row(1, MEETING_POST), row(2, "Prueba")]))).toEqual([
    id(1),
    id(2),
  ]);
});

it("is still offered when only an activity stays confirmed", () => {
  const html = card([row(1, MEETING_POST, "unavailable"), row(2, "Prueba")]);
  expect(html).toContain(">Ya no puedo</button>");
  expect(sent(html)).toEqual([id(2)]);
});

it("unticking keeps that place and ticking lets it go again", () => {
  const rows = ownTurn(
    id(9),
    [row(1, MEETING_POST), row(2, "Prueba")],
    "confirmed",
  ).giveUp!.rows;
  const onKeep = vi.fn();
  const change = (kept: string[], index: number, checked: boolean) => {
    const labels = GiveUpChoice({ rows, kept, onKeep }).props
      .children[1] as ReactElement<{ children: unknown[] }>[];
    const input = labels[index].props.children.find((child) =>
      isValidElement(child),
    ) as ReactElement<{ onChange: (e: unknown) => void }>;
    input.props.onChange({ target: { checked } });
  };
  change([], 1, false);
  expect(onKeep).toHaveBeenLastCalledWith([id(2)]);
  change([id(2)], 1, true);
  expect(onKeep).toHaveBeenLastCalledWith([]);
});
