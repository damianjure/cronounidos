import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  comparisonRetry,
  connectionRetry,
} from "../src/lib/editor/publish-preview";

// F12A (auditoría UX 14/12): si la versión publicada no carga, no se publica a
// ciegas: se avisa y se ofrece reintentar antes de decidir.
describe("comparisonRetry", () => {
  it("asks to retry when the published version fails to load", () => {
    const dialog = comparisonRetry({ ok: false, message: "No se pudo leer." });
    expect(dialog).not.toBeNull();
    expect(dialog?.title).toBe("No se pudo cargar la comparación");
    expect(dialog?.confirmLabel).toBe("Reintentar");
    expect(dialog?.cancelLabel).toBe("Seguir editando");
  });
  it("lets the publish confirmation through when the comparison loads", () => {
    expect(comparisonRetry({ ok: true, blocks: [] })).toBeNull();
  });
  it("skips the comparison in demo mode", () => {
    expect(comparisonRetry(null)).toBeNull();
  });
});

// Pasada en el celular (25/12/2026): sin conexión, «Publicar» no decía nada.
describe("publicar sin conexión", () => {
  it("dice que no se publicó y ofrece reintentar", () => {
    expect(connectionRetry.title).toBe("No se pudo publicar");
    expect(connectionRetry.description).toContain("No se publicó nada");
    expect(connectionRetry.confirmLabel).toBe("Reintentar");
  });
  it("el rechazo de las lecturas llega a esa pregunta", () => {
    const flow = readFileSync(
      "src/components/editor/use-publish-flow.tsx",
      "utf8",
    );
    expect(flow).toMatch(/\.catch\(\s*\(\) => "unreachable" as const,?\s*\)/);
    expect(flow).toContain("await confirm(connectionRetry)");
  });
});
