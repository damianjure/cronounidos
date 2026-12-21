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

const props = {
  teams: [
    { id: "t-music", name: "Música", active: true, area_key: null },
    { id: "t-prog", name: "Coordinación", active: true, area_key: "program" },
  ],
  roles: [],
  canContact: true,
  canAdmin: true,
  people: [],
  onDirty: () => {},
  onBusy: () => {},
  onCancel: () => {},
  onAnother: () => {},
};
const render = (initial: Record<string, string>) =>
  renderToStaticMarkup(
    createElement(PersonCreateForm, { ...props, initialValues: initial }),
  );

it("keeps the level selector of the new-person form without a description until a level is chosen", () => {
  const html = render({ firstName: "Eva", lastName: "Ficticia" });
  expect(html).toContain("Acceso a Crono US");
  expect(html).not.toContain("Ver todo lo que puede");
});
