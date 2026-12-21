import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The «Entre equipos» tabs, their per-role visibility, their numbers and the
// header went with /notas and /pedidos: «Bandeja» is one screen (see
// tests/nav.test.ts for who sees it and tests/bandeja-*.test.ts for its tabs).
describe("textos y rutas", () => {
  const read = (f: string) => readFileSync(f, "utf8");
  it("las reglas viven en los formularios y no en subtítulos", () => {
    const notas = read("src/components/notes/new-note-form.tsx");
    const pedidos = read("src/components/requests/new-request-form.tsx");
    expect(notas).not.toContain("Dejá una nota a uno o varios equipos");
    expect(notas).toContain("Mencionar a (opcional)");
    expect(notas).toContain("solo la leen quien la escribe");
    expect(pedidos).not.toContain("Un pedido tiene una reunión");
    expect(pedidos).toContain("La primera respuesta lo cierra.");
  });
  it("el detalle vuelve a la Bandeja y las rutas viejas ya no tienen página (redirigen)", () => {
    expect(read("src/app/(interno)/notas/[id]/page.tsx")).toContain(
      "‹ Bandeja",
    );
    expect(() => read("src/app/(interno)/notas/[id]/page.tsx")).not.toThrow();
    for (const f of [
      "notas/page",
      "pedidos/page",
      "avisos/page",
      "respuestas/page",
    ])
      expect(() => read(`src/app/(interno)/${f}.tsx`)).toThrow();
  });
});
