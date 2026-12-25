import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

// Audit 2026-11-03 (M2): «Eliminar» and «Cancelar reunión» looked like «Editar»,
// and the main approval action was a borderless ghost button.
const read = (path: string) => readFileSync(path, "utf8");

describe("destructive actions", () => {
  it("has a danger button style that uses the danger token", () => {
    expect(read("src/components/ui/button.tsx")).toContain(
      'danger: "button-danger"',
    );
    const css = readAppCss();
    const rule = css.match(/\.button-danger \{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toContain("border-color: var(--danger)");
    expect(rule).toContain("color: var(--danger)");
  });

  const destructive: [string, RegExp][] = [
    [
      "src/app/(interno)/cronograma/catalogos/page.tsx",
      /variant="danger">\s*Eliminar tipo/,
    ],
    [
      "src/app/(interno)/cronograma/catalogos/page.tsx",
      /variant="danger">\s*Eliminar plantilla/,
    ],
    [
      "src/components/contenidos/contenidos-view.tsx",
      /variant="danger">Eliminar<\/SubmitButton>/,
    ],
    [
      "src/components/contenidos/contenidos-view.tsx",
      /variant="danger">\s*Eliminar archivo privado/,
    ],
    [
      "src/components/editor/cancel-meeting-form.tsx",
      /variant="danger"[^>]*>\s*Cancelar reunión/,
    ],
    [
      "src/components/directory/delete-form.tsx",
      /variant="danger">Confirmar eliminación/,
    ],
  ];
  for (const [file, pattern] of destructive) {
    it(`${file} marks ${pattern.source} as danger`, () => {
      expect(read(file)).toMatch(pattern);
    });
  }

  it("makes «Revisar» the primary action of «Por aprobar»", () => {
    const page = read("src/components/personas/por-aprobar.tsx");
    expect(page).toMatch(/button button-primary[\s\S]{0,120}Revisar/);
  });
});
