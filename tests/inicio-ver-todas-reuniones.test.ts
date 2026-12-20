import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/confirmation-actions", () => ({ respondAssignments: vi.fn() }));
vi.mock("@/components/calendar/add-to-calendar", () => ({
  AddToCalendar: () => null,
}));
import { AssignmentDates } from "@/components/inicio/assignment-card";

const own = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    title: "Culto",
    startsAt: "2099-03-03T13:00:00Z",
    date: "2099-03-03",
    pending: false,
    post: "Guitarra",
    status: "confirmed" as const,
  },
];
const render = (assignments: typeof own, moreMeetings = 0) =>
  renderToStaticMarkup(
    createElement(AssignmentDates, {
      assignments,
      meetings: [],
      moreMeetings,
      failed: false,
      days: false,
      showCalendar: false,
    }),
  );

it("a person with a post of their own gets one row to every meeting", () => {
  const html = render(own);
  expect(html).toContain("Ver todas las reuniones");
  expect(html).toContain('href="/cronograma"');
});
it("with no date of their own the list already says «Próximas» and links once", () => {
  expect(render([])).not.toContain("Ver todas las reuniones");
});
