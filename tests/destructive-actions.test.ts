import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Audit 2026-11-03 (M2): «Eliminar» and «Cancelar reunión» looked like «Editar»,
// and the main approval action was a borderless ghost button.
const read = (path: string) => readFileSync(path, "utf8");

describe("destructive actions", () => {
  it("has a danger button style that uses the danger token", () => {
    expect(read("src/components/ui/button.tsx")).toContain(
      'danger: "button-danger"',
    );
    const css = read("src/app/globals.css");
    const rule = css.match(/\.button-danger \{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toContain("border-color: var(--danger)");
    expect(rule).toContain("color: var(--danger)");
  });

  const destructive: [string, RegExp][] = [
    [
      "src/app/(interno)/cronograma/catalogos/page.tsx",
      /variant="danger">Eliminar tipo/,
    ],
    [
      "src/app/(interno)/cronograma/catalogos/page.tsx",
      /variant="danger">\s*Eliminar plantilla/,
    ],
    [
      "src/app/(interno)/cronograma/contenidos/page.tsx",
      /variant="danger">Eliminar<\/SubmitButton>/,
    ],
    [
      "src/app/(interno)/cronograma/contenidos/page.tsx",
      /variant="danger">\s*Eliminar archivo privado/,
    ],
    [
      "src/components/editor/cancel-meeting-form.tsx",
      /variant="danger"[^>]*>\s*Cancelar reunión/,
    ],
    [
      "src/app/(interno)/personas/page.tsx",
      /variant="danger">Confirmar eliminación/,
    ],
  ];
  for (const [file, pattern] of destructive) {
    it(`${file} marks ${pattern.source} as danger`, () => {
      expect(read(file)).toMatch(pattern);
    });
  }

  it("makes «Revisar y aprobar» the primary action", () => {
    const page = read("src/app/(interno)/administracion/personas/page.tsx");
    expect(page).toMatch(/button button-primary[\s\S]{0,120}Revisar y aprobar/);
  });
});
