// The person picked in «Invitar a Pastor» travels in the `person` field that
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
      selectedPerson: people[3].id,
    }),
  );
  expect(html).toContain(
    `<input type="hidden" name="person" value="${people[3].id}"/>`,
  );
  // Only a Pastor: Admin names who leads a team, so there is no access to choose.
  expect(html).toContain('<input type="hidden" name="access" value="pastor"/>');
  expect(html).not.toContain("<select");
});
