import { expect, it } from "vitest";
import { AUTOSAVE_DELAY_MS, shouldAutosave } from "@/lib/editor/autosave";

const base = { dirty: true, busy: false, error: "", demo: false };
it("guarda solo con cambios y sin nada que lo impida", () => {
  expect(shouldAutosave(base)).toBe(true);
  expect(shouldAutosave({ ...base, dirty: false })).toBe(false);
  expect(shouldAutosave({ ...base, busy: true })).toBe(false);
  expect(shouldAutosave({ ...base, demo: true })).toBe(false);
});
it("un error pendiente frena el reintento automático", () => {
  expect(shouldAutosave({ ...base, error: "Sin conexión" })).toBe(false);
});
it("espera una pausa antes de guardar", () => {
  expect(AUTOSAVE_DELAY_MS).toBeGreaterThanOrEqual(2000);
});
