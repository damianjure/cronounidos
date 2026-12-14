import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { describeRole, levelRoleKey } from "../src/lib/area-roles";
import { RoleSelect } from "../src/components/personas/role-select";

const note = "Sigue en el equipo, sin acceso para manejarlo.";
const render = (defaultValue: string) =>
  renderToStaticMarkup(
    createElement(RoleSelect, {
      name: "level",
      label: "Rol",
      emptyLabel: "Solo participa",
      emptyNote: note,
      defaultValue,
      options: [
        {
          value: "collaborator",
          label: "Integrante",
          description: describeRole(levelRoleKey("collaborator", null)),
        },
      ],
    }),
  );

it("says what «Solo participa» keeps, only while it is chosen", () => {
  expect(render("")).toContain(note);
  expect(render("collaborator")).not.toContain(note);
});
