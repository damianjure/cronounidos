// «Ahora» items 8 and 10 of docs/PENDIENTES.md (owner approved «Sí, arrancá», 08/12/2026).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const page = read("src/app/(interno)/cronograma/[id]/ver/consultation.tsx");
const server = read("src/lib/agenda/server.ts");

describe("Programa · «Hay cambios sin publicar.»", () => {
  it("is not shown on a finished or cancelled meeting (nobody can edit it)", () => {
    // canEdit is already false for finished/cancelled meetings...
    expect(server).toMatch(
      /canEdit: Boolean\(\s*edit\.data && !\["finished", "cancelled"\]\.includes\(m\.status\),?\s*\)/,
    );
    // ...so the notice must also depend on it.
    expect(page).toMatch(
      /agenda\.hasDraft && agenda\.canEdit && \(?\s*<p className="muted">Hay cambios sin publicar\.<\/p>/,
    );
  });

  it("still shows for an editable meeting with unpublished changes", () => {
    expect(page).toContain("Hay cambios sin publicar.");
    expect(page).toContain("agenda.hasDraft");
  });
});
