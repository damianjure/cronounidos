// The person picked in «Invitar con acceso» travels in the `person` field that
// inviteProgramAccess reads (see program-invites.test.ts for the action).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { ProgramInvitations } from "@/components/program-invitations";

vi.mock("server-only", () => ({}));

it("submits the chosen person id as the same `person` field", () => {
  const people = Array.from({ length: 30 }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    name: `Persona ${i}`,
  }));
  const html = renderToStaticMarkup(
    createElement(ProgramInvitations, {
      people,
      options: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ] as never,
      selectedPerson: people[3].id,
      open: true,
    }),
  );
  expect(html).toContain(
    `<input type="hidden" name="person" value="${people[3].id}"/>`,
  );
  expect(html).toMatch(/<select name="access"/);
});
