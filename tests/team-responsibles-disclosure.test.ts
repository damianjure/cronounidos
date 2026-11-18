import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
vi.mock("@/app/(interno)/cronograma/[id]/equipos/[teamId]/actions", () => ({
  editTeamResponsible: vi.fn(),
}));
vi.mock("@/app/(interno)/confirmaciones/actions", () => ({
  setAssignmentNote: vi.fn(),
}));
vi.mock("@/components/submit-button", () => ({
  SubmitButton: () => null,
}));
import { TeamResponsibles } from "@/components/editor/team-responsibles";
const id = "10000000-0000-4000-8000-000000000001";
const render = (availabilityException = false) =>
  renderToStaticMarkup(
    h(TeamResponsibles, {
      meetingId: id,
      teamId: id,
      blockId: id,
      availabilityException,
      data: {
        version: 1,
        people: [],
        roles: [],
        blocks: [{ id, responsibles: [] }],
      },
    }),
  );
it("keeps the exceptional reason folded in the normal add flow", () => {
  expect(render()).toContain(
    "<details><summary>Excepción de disponibilidad</summary>",
  );
});
it("opens the exception after the server reports unavailable, retaining the input limits", () => {
  const html = render(true);
  expect(html).toContain(
    '<details open=""><summary>Excepción de disponibilidad</summary>',
  );
  expect(html).toContain('name="unavailableReason"');
  expect(html).toContain('minLength="3"');
  expect(html).toContain('maxLength="300"');
});

it("reads «Aún no sabe» and offers the note, returning to the team editor", () => {
  const html = renderToStaticMarkup(
    h(TeamResponsibles, {
      meetingId: id,
      teamId: id,
      blockId: id,
      data: {
        version: 1,
        people: [],
        roles: [],
        blocks: [
          {
            id,
            responsibles: [
              {
                assignmentId: id,
                personName: "Ana Ficticia",
                roleName: "Cámara 1",
                status: "unsure" as const,
                note: "Llegá a las 9:30",
              },
            ],
          },
        ],
      },
    }),
  );
  expect(html).toContain("Aún no sabe");
  expect(html).not.toContain("Pendiente");
  expect(html).toContain("Nota: Llegá a las 9:30");
  expect(html).toContain('name="back" value="equipo"');
});
