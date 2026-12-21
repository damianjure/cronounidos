import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/app/(interno)/avisos/actions", () => ({
  decideSwapFromNotice: vi.fn(),
}));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({
      children,
      name,
      value,
    }: {
      children: import("react").ReactNode;
      name?: string;
      value?: string;
    }) => React.createElement("button", { name, value }, children),
  };
});
import { SwapCard } from "@/components/bandeja/cambio";
import { assignmentNoticeList } from "@/lib/notifications/model";

// Ported from tests/avisos-botones.test.ts: the swap the planner decides is a
// card of «Responder» now, with its two answers and the text buttons.
const id = (i: number) =>
  `40000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
const [notice] = assignmentNoticeList.parse([
  {
    id: id(1),
    kind: "planner_swap_request",
    assignment_id: id(101),
    meeting_id: id(201),
    payload_json: { title: "Reunión 1", date: "2099-12-13", time: "10:00" },
    created_at: "2026-12-01T12:00:00Z",
    read_at: null,
  },
]);
const html = () =>
  renderToStaticMarkup(
    SwapCard({ swap: { notice, date: "2099-12-13" } }),
  ).replaceAll("<!-- -->", "");

it("approves or rejects in place, sending only the notice", () => {
  const out = html();
  expect(out).toContain(`name="noticeId" value="${id(1)}"`);
  expect(out).toContain('value="approve" name="decision">Aprobar cambio<');
  expect(out).toContain('value="reject" name="decision">Rechazar<');
  // Nobody is offered to answer an assignment from here.
  expect(out).not.toContain(">Confirmar<");
  expect(out).not.toContain(">No puedo<");
});

it("«Ver reunión» sits in a row of text buttons", () => {
  expect(html()).toMatch(
    /<div class="notice-links">[\s\S]*class="button-text touch-link"[^>]*>/,
  );
});

it("the row's links are not underlined", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  expect(css).toMatch(
    /\.notice-links \.touch-link\s*\{[^}]*text-decoration:\s*none/,
  );
  expect(css).toMatch(/\.notice-links\s*\{[^}]*flex-wrap:\s*wrap/);
});
