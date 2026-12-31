import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

const css = readAppCss();

it("fields in .field-group get the same visible control border as .field", () => {
  const block = css.match(
    /\.field textarea,\s*\.field input,\s*\.field select,[^{]*\{[^}]*\}/,
  )![0];
  expect(block).toContain(".field-group > select");
  expect(block).toContain(".field-group > textarea");
  expect(block).toContain("border-color: var(--control)");
});

it("the person's file wraps its selects in .field and its checkboxes in .check-row so both are aligned controls", () => {
  const src = readFileSync("src/components/personas/access-block.tsx", "utf8");
  // Two selects moved into RoleSelect (stage 6.2) and the directory person into
  // PersonLinkField, same wrapper. Left here: «Permiso» and «Dónde».
  expect(src.match(/<label className="field">/g)).toHaveLength(2);
  const personLink = readFileSync(
    "src/components/personas/person-link-field.tsx",
    "utf8",
  );
  expect(personLink.match(/<label className="field">/g)).toHaveLength(1);
  // A new account: each chosen team's level, «Admin» and «Pastor».
  const approve = readFileSync(
    "src/components/personas/approve-form.tsx",
    "utf8",
  );
  expect(approve.match(/<label className="field">/g)).toHaveLength(1);
  expect(
    approve.match(/<label (key=\{t\.id\} )?className="check-row">/g),
  ).toHaveLength(3);
  const roleSelect = readFileSync(
    "src/components/personas/role-select.tsx",
    "utf8",
  );
  expect(roleSelect.match(/<label className="field">/g)).toHaveLength(1);
  // «Admin», «Pastor» y la confirmación de «Eliminar cuenta»: la caja junto a su texto.
  expect(src.match(/<label className="check-row">/g)).toHaveLength(3);
  expect(src).not.toMatch(/<label>\s*(Vincular|Rol especial|\{t\.name\})/);
});

it("the coverage table's sticky cells cannot widen the document", () => {
  expect(css).toMatch(/\.coverage-table-scroll \{[^}]*contain: paint/);
});

it("«Ahora no» of a tour offer is an outline button, not a second filled one", () => {
  const src = readFileSync("src/components/tour/tour-offer.tsx", "utf8");
  expect(src).toMatch(/<Button[^<]*variant="outline"[^<]*>\s*Ahora no/);
});
