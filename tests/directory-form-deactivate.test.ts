import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

// Solo Administración desactiva a una persona. A quien no lo es, el formulario
// no le ofrece una casilla que la base va a rechazar; reactivar y crear siguen.
vi.mock("server-only", () => ({}));
vi.mock("@/app/(interno)/personas/actions", () => ({
  saveDirectoryItem: vi.fn(),
}));
import { DirectoryForm } from "@/components/directory/directory-form";

const person = (active: boolean) => ({
  id: "11111111-1111-4111-8111-000000000001",
  first_name: "Ana",
  last_name: "Ficticia",
  active,
});
const render = (
  item: ReturnType<typeof person> | undefined,
  canDeactivate?: boolean,
) =>
  renderToStaticMarkup(
    createElement(DirectoryForm, {
      kind: "people",
      item,
      ...(canDeactivate === undefined ? {} : { canDeactivate }),
    }),
  );
const checkbox = (html: string) =>
  html.match(/<input[^>]*name="active"[^>]*>/)![0];

it("una persona activa: quien no es Administración ve la casilla bloqueada y por qué", () => {
  const html = render(person(true), false);
  expect(checkbox(html)).toContain("disabled");
  expect(html).toContain("Solo Admin puede desactivar a una persona.");
});

it("Administración, o sin indicar nada, la casilla funciona como siempre", () => {
  expect(checkbox(render(person(true), true))).not.toContain("disabled");
  expect(checkbox(render(person(true)))).not.toContain("disabled");
  expect(render(person(true), true)).not.toContain("Solo Admin puede");
});

it("reactivar y crear no se bloquean para nadie", () => {
  expect(checkbox(render(person(false), false))).not.toContain("disabled");
  expect(checkbox(render(undefined, false))).not.toContain("disabled");
});

// Owner decision 30/12/2026: the same for a team that has a Responsable.
const renderTeam = (canDeactivate: boolean) =>
  renderToStaticMarkup(
    createElement(DirectoryForm, {
      kind: "teams",
      item: {
        id: "11111111-1111-4111-8111-000000000002",
        name: "Jóvenes",
        active: true,
      },
      canDeactivate,
    }),
  );

it("a team with a Responsable: the box is locked, says why and leaves «active» alone", () => {
  const html = renderTeam(false);
  expect(html).toMatch(/<input[^>]*type="checkbox"[^>]*disabled/);
  expect(html).toContain(
    "Solo Admin puede desactivar un equipo con Responsable.",
  );
  // Without it, renaming the team would be read as deactivating it.
  expect(html).toContain(
    '<input type="hidden" name="activeLocked" value="1"/>',
  );
  expect(html).not.toContain('type="hidden" name="active"');
});

it("Admin, or a team that nobody leads, keeps the box open", () => {
  const html = renderTeam(true);
  expect(html).not.toMatch(/<input[^>]*type="checkbox"[^>]*disabled/);
  expect(html).not.toContain("Solo Admin puede");
});
