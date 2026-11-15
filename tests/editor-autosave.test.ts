import { expect, it } from "vitest";
import { AUTOSAVE_DELAY_MS, shouldAutosave } from "@/lib/editor/autosave";

const base = { dirty: true, busy: false, saveFailed: false, demo: false };
it("guarda solo con cambios y sin nada que lo impida", () => {
  expect(shouldAutosave(base)).toBe(true);
  expect(shouldAutosave({ ...base, dirty: false })).toBe(false);
  expect(shouldAutosave({ ...base, busy: true })).toBe(false);
  expect(shouldAutosave({ ...base, demo: true })).toBe(false);
});
it("un guardado fallido frena el reintento automático", () => {
  expect(shouldAutosave({ ...base, saveFailed: true })).toBe(false);
});
it("un error que no es de guardado no lo frena (EDIT-6)", () => {
  // Crear persona, vista previa o justificar fallan sin tocar el guardado.
  expect(shouldAutosave({ ...base, saveFailed: false })).toBe(true);
});
it("espera una pausa antes de guardar", () => {
  expect(AUTOSAVE_DELAY_MS).toBeGreaterThanOrEqual(2000);
});
