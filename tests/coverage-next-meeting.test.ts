import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { CoverageMatrix } from "@/components/coverage-matrix";
import {
  meetingCoverageState,
  selectedMeetingId,
  type MatrixRow,
} from "@/lib/staffing/coverage";

vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.ComponentProps<"a">) =>
    React.createElement("a", props, children),
}));

const meetings = [
  { id: "past", title: "Pasada", date: "2026-12-01" },
  { id: "next", title: "Ensayo ficticio", date: "2026-12-10" },
  { id: "later", title: "Culto ficticio", date: "2026-12-13" },
];
const row = (meetingId: string, status: MatrixRow["status"]): MatrixRow => ({
  meetingId,
  teamId: "t1",
  teamName: "Música",
  roleId: "r1",
  roleName: "Guitarra",
  priority: "required",
  status,
});
const html = (rows: MatrixRow[], wanted?: string) =>
  renderToStaticMarkup(
    React.createElement(CoverageMatrix, {
      meetings,
      rows,
      today: "2026-12-04",
      wanted,
    }),
  );

it("opens on the next meeting, whether or not it is missing people", () => {
  expect(selectedMeetingId(meetings, "2026-12-04")).toBe("next");
  expect(selectedMeetingId(meetings, "2026-12-10")).toBe("next");
});
it("keeps the chosen meeting and falls back to the last one of a past month", () => {
  expect(selectedMeetingId(meetings, "2026-12-04", "later")).toBe("later");
  expect(selectedMeetingId(meetings, "2026-12-04", "unknown")).toBe("next");
  expect(selectedMeetingId(meetings, "2027-01-01")).toBe("later");
  expect(selectedMeetingId([], "2026-12-04")).toBe("");
});
it("says complete, how many are missing, or that there are no positions", () => {
  expect(meetingCoverageState([])).toEqual({ kind: "none" });
  expect(meetingCoverageState([row("a", "confirmed")])).toEqual({
    kind: "complete",
  });
  expect(
    meetingCoverageState([row("a", "pending"), row("a", "confirmed")]),
  ).toEqual({ kind: "missing", missing: 1 });
});
it("shows the state of the selected meeting and names it only once", () => {
  expect(html([row("later", "pending")])).toContain("Sin puestos");
  expect(html([row("next", "confirmed")])).toContain("Completo");
  expect(html([row("next", "pending")])).toContain("Falta 1");
  const mobile = html([row("next", "confirmed")]).split("coverage-mobile")[1];
  expect(mobile.match(/Ensayo ficticio/g)).toHaveLength(1);
  expect(mobile).toContain('href="/cronograma/next/personas?volver=puestos"');
  expect(mobile).toContain("Abrir reunión");
  expect(mobile).toContain("Cómo funciona");
});
it("without positions the card is a single row that opens the meeting", () => {
  const card = html([]).split("coverage-mobile")[1].split("coverage-how")[0];
  expect(card).toMatch(
    /class="tap-row"><a href="\/cronograma\/next\/personas\?volver=puestos".*?Sin puestos.*?Abrir reunión/,
  );
  expect(card).not.toContain("button-outline");
});
