import { createElement } from "react";
import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("@/app/(interno)/personas/create-actions", () => ({
  createPerson: vi.fn(),
}));
vi.mock("@/app/(interno)/team-person-request-actions", () => ({
  requestTeamPerson: vi.fn(),
}));
import { PersonCreateForm } from "../src/components/directory/person-create-panel";
import { createPerson } from "@/app/(interno)/personas/create-actions";

const props = {
  teams: [],
  roles: [],
  canContact: true,
  canAdmin: true,
  people: [
    { id: "p-ana", name: "Ana Ficticia", email: "ana@ejemplo.test" },
    { id: "p-luz", name: "Luz Ficticia", email: null },
  ],
  onDirty: () => {},
  onBusy: () => {},
  onCancel: () => {},
  onAnother: () => {},
};
const render = (initial: Record<string, string>) =>
  renderToStaticMarkup(
    createElement(PersonCreateForm, { ...props, initialValues: initial }),
  );

it("offers an existing person with the same email and does not allow saving a duplicate", () => {
  const html = render({
    firstName: "Otra",
    lastName: "Persona",
    email: "ANA@ejemplo.test",
  });
  expect(html).toContain("Usar esta persona");
  expect(html).toContain("/personas?view=personas&amp;person=p-ana");
  expect(html).toContain("Crear de todos modos");
  expect(html).not.toContain('value="save"');
  expect(html).not.toContain("Guardar e invitar");
  expect(createPerson).not.toHaveBeenCalled();
});
it("offers an existing person with the same full name", () => {
  const html = render({ firstName: "luz", lastName: "FICTICIA" });
  expect(html).toContain("Usar esta persona");
  expect(html).toContain("p-luz");
});
it("keeps the normal save flow when nothing matches", () => {
  const html = render({ firstName: "Eva", lastName: "Ficticia" });
  expect(html).not.toContain("Usar esta persona");
  expect(html).toContain('value="save"');
  expect(html).not.toContain("Crear de todos modos");
});
it("says what is missing while the invitation button is disabled", () => {
  const html = render({ firstName: "Eva", lastName: "Ficticia" });
  expect(html).toContain('aria-describedby="invite-missing"');
  expect(html).toContain("Para invitar, elegí un acceso.");
});
