import { describe, expect, it } from "vitest";
import { comparisonRetry } from "../src/lib/editor/publish-preview";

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
