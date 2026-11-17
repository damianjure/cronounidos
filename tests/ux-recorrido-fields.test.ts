import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");

it("fields in .field-group get the same visible control border as .field", () => {
  const block = css.match(
    /\.field textarea,\s*\.field input,\s*\.field select,[^{]*\{[^}]*\}/,
  )![0];
  expect(block).toContain(".field-group > select");
  expect(block).toContain(".field-group > textarea");
  expect(block).toContain("border-color: var(--control)");
});

it("the person's file wraps its selects in .field and its checkboxes in .check-row so both are aligned controls", () => {
  const src = readFileSync(
    "src/app/(interno)/administracion/personas/[userId]/page.tsx",
    "utf8",
  );
  expect(src.match(/<label className="field">/g)).toHaveLength(3);
  // «Pastor» y la confirmación de «Eliminar cuenta»: la caja junto a su texto.
  expect(src.match(/<label className="check-row">/g)).toHaveLength(2);
  expect(src).not.toMatch(/<label>\s*(Vincular|Rol especial|\{t\.name\})/);
});

it("the coverage table's sticky cells cannot widen the document", () => {
  expect(css).toMatch(/\.coverage-table-scroll \{[^}]*contain: paint/);
});

it("«Ocultar» of the welcome is an outline button, not a second filled one", () => {
  const src = readFileSync("src/app/(interno)/inicio/page.tsx", "utf8");
  expect(src).toContain(
    '<SubmitButton variant="outline">Ocultar</SubmitButton>',
  );
});
