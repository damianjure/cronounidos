import { createElement as h, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

// The dialog only exists once opened: the form is replaced by a stub that
// prints the question it would ask.
vi.mock("server-only", () => ({}));
vi.mock("@/lib/confirmation-actions", () => ({
  respondAssignments: vi.fn(),
  setAssignmentNote: vi.fn(),
}));
vi.mock("@/lib/staffing-actions", () => ({
  adjustPosition: vi.fn(),
  releasePosition: vi.fn(),
  replaceBlockPerson: vi.fn(),
  staffPosition: vi.fn(),
}));
vi.mock("@/components/confirm-form", () => ({
  ConfirmForm: ({
    confirm,
    children,
  }: {
    confirm: { title: string; description: string; confirmLabel: string };
    children: ReactNode;
  }) =>
    h(
      "form",
      { "data-ask": "" },
      h("q", null, confirm.title),
      h("em", null, confirm.description),
      h("b", null, confirm.confirmLabel),
      children,
    ),
}));

import { PositionHistory } from "@/components/meeting/position-forms";
import {
  personasSheets,
  releaseNote,
} from "@/components/meeting/personas-sheets";
import type { PositionsBoard } from "@/lib/staffing/board";
import { peoplePlaces, type Post } from "@/lib/staffing/people-places";

const uid = (n: number) =>
  `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const hugo = uid(1),
  meeting = uid(2),
  team = uid(3);
const post = (over: Partial<Post> = {}): Post => ({
  id: uid(4),
  role: "Batería",
  priority: "critical",
  index: 1,
  assignment: {
    id: uid(5),
    personId: hugo,
    personName: "Hugo Medina",
    status: "confirmed",
    respondedAt: null,
  },
  history: [
    { personName: "Hugo Medina", status: "confirmed", replaced: false },
  ],
  ...over,
});
function sheet({
  canAssign = true,
  closed = false,
  published = true,
  accounts = true,
  blocked = false,
  status = "confirmed" as "confirmed" | "unavailable",
} = {}) {
  const held = post();
  const board = {
    view: {
      meetingId: meeting,
      title: "Domingo",
      version: 9,
      closed,
      teams: [
        {
          id: team,
          name: "Banda",
          configure: false,
          canAssign,
          roles: [],
          people: [],
          positions: [{ ...held, assignment: { ...held.assignment!, status } }],
        },
      ],
    },
    blockPeople: [],
    day: undefined,
    assignGroups: () => [],
    nobodyAsked: () => false,
    unchecked: () => false,
    accountBlocked: () => blocked,
    withoutAccount: () => new Map(accounts ? [] : [[hugo, null]]),
  } as unknown as PositionsBoard;
  const sheets = personasSheets({
    id: meeting,
    board,
    people: peoplePlaces(board, []),
    published,
    coordination: new Map(),
  });
  return renderToStaticMarkup(sheets[`persona:${hugo}`].body as never);
}
const ask = (html: string) => {
  const form = html.match(/<form data-ask="">.*?<\/form>/)?.[0];
  if (!form) return null;
  const read = (tag: string) =>
    form.match(new RegExp(`<${tag}>(.*?)</${tag}>`))?.[1];
  return { question: read("q"), detail: read("em"), button: read("b"), form };
};

it("asks with the person, the post and what happens next", () => {
  const html = sheet();
  const found = ask(html)!;
  expect(found.question).toBe("¿Quitar a Hugo Medina de Batería?");
  expect(found.detail).toBe(
    "El puesto queda vacío. Le avisamos a Hugo que ya no está.",
  );
  expect(found.button).toBe("Quitar del puesto");
  expect(found.form).toContain(`name="expected" value="${uid(5)}"`);
  expect(found.form).toContain('name="version" value="9"');
  // Above the history of the post, inside «Más opciones».
  expect(html.indexOf("Más opciones")).toBeLessThan(html.indexOf("data-ask"));
  expect(html.indexOf("data-ask")).toBeLessThan(
    html.indexOf("Historial de personas"),
  );
});

it("promises a notice only when one goes out", () => {
  expect(ask(sheet({ published: false }))!.detail).toBe(
    "El puesto queda vacío.",
  );
  expect(ask(sheet({ status: "unavailable" }))!.detail).toBe(
    "El puesto queda vacío.",
  );
  // Suspended or deleted: the notice would reach nobody.
  expect(ask(sheet({ blocked: true }))!.detail).toBe("El puesto queda vacío.");
  expect(ask(sheet({ accounts: false }))!.detail).toBe(
    "El puesto queda vacío. Hugo no tiene cuenta: avisale vos.",
  );
  expect(
    releaseNote(
      { withoutAccount: () => new Map(), accountBlocked: () => false },
      team,
      post().assignment!,
      true,
    ),
  ).toBe("Le avisamos a Hugo que ya no está.");
});

it("is not offered to who cannot staff the post, nor once the meeting closed", () => {
  expect(ask(sheet({ canAssign: false }))).toBeNull();
  expect(ask(sheet({ closed: true }))).toBeNull();
});

it("the history of the post says it, and never «Reemplazado»", () => {
  const html = renderToStaticMarkup(
    h(PositionHistory, {
      position: post({
        history: [
          {
            personName: "Hugo Medina",
            status: "confirmed",
            released: true,
            replaced: true,
          },
        ],
      }),
    }),
  );
  expect(html).toContain("Hugo Medina · Confirmado · Se quitó del puesto");
  expect(html).not.toContain("Reemplazado");
});
