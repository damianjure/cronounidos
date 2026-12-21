import { resolveDesignTokens } from "./helpers/css-rules";
// Design sweep 08/12/2026, second round (owner approved «Dale»): one primary
// button per screen, a searchable person picker and a live timer that fits one
// line. Rules: DESIGN.md «Reglas medibles del Estándar».
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ProgramInvitations } from "@/components/program-invitations";

vi.mock("server-only", () => ({}));

const read = (path: string) => readFileSync(path, "utf8");
const css = read("src/app/globals.css");

describe("D. one primary button per screen", () => {
  it("editor: «Enviar cambios al vivo» is an outline button", () => {
    const src = read("src/components/live/live-changes-panel.tsx");
    const label = src.indexOf("Enviar cambios al vivo\n");
    const open = src.lastIndexOf("<Button", label);
    expect(open).toBeGreaterThan(-1);
    const tag = src.slice(open, label);
    expect(tag).toContain('variant="outline"');
  });

  it("Programa tab: «Editar» is not primary (the «Te toca» «Confirmar» is)", () => {
    const src = read("src/app/(interno)/cronograma/[id]/ver/page.tsx");
    expect(src).not.toContain("button-primary");
    const links = src.match(
      /className="button button-outline"\s+href=\{`\/cronograma\/\$\{id\}\$\{origin\}`\}\s*>\s*Editar/g,
    );
    expect(links).toHaveLength(2);
  });
});

describe("E. «Invitar con acceso» person picker", () => {
  const people = Array.from({ length: 30 }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    name: `Persona ${i}`,
  }));
  const render = (selectedPerson?: string) =>
    renderToStaticMarkup(
      createElement(ProgramInvitations, {
        people,
        options: [
          { value: "a", label: "A" },
          { value: "b", label: "B" },
        ] as never,
        selectedPerson,
        open: true,
      }),
    );

  it("is a search-as-you-type combobox, not a 30-option select", () => {
    const html = render();
    expect(html).toContain('role="combobox"');
    expect(html).not.toMatch(/<select name="person"/);
    // «Acceso» stays a select.
    expect(html).toMatch(/<select name="access"/);
  });

  it("submits the chosen person id as the same `person` field", () => {
    const html = render(people[3].id);
    expect(html).toContain(
      `<input type="hidden" name="person" value="${people[3].id}"/>`,
    );
    const action = read("src/app/(interno)/personas/invitaciones-actions.ts");
    expect(action).toContain('person: form.get("person")');
  });
});

describe("F. live timer fits one line", () => {
  it("hours text is flagged and sized from the viewport, no wrapping", () => {
    const src = read("src/components/live/live-console.tsx");
    expect(src).toContain("data-long");
    const at = css.lastIndexOf(".live-now .live-timer[data-long]");
    expect(at).toBeGreaterThan(-1);
    const rule = resolveDesignTokens(css.slice(at, css.indexOf("}", at)));
    expect(rule).toContain("white-space: nowrap");
    expect(rule).toMatch(/font-size: clamp\(/);
    expect(rule).toContain("100vw");
    // The minutes-only size is untouched.
    expect(resolveDesignTokens(css)).toContain(
      ".live-now .live-timer { font-size: clamp(3rem, 17.8vw, 5rem);",
    );
  });
});
