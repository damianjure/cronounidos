import { describe, expect, it } from "vitest";
import {
  emptyFieldDraft,
  hasPendingField,
  parseFieldDraft,
  parseFieldOptions,
} from "@/lib/editor/field-draft";

const base = {
  key: "campo_a",
  label: "Campo A",
  type: "text" as const,
  options: "",
};

describe("parseFieldDraft", () => {
  it("acepta un campo de texto válido", () => {
    const r = parseFieldDraft(base, []);
    expect(r.ok && r.field).toMatchObject({ key: "campo_a", type: "text" });
  });
  it("parsea las opciones solo para selección", () => {
    expect(parseFieldOptions(" a, ,b ,")).toEqual(["a", "b"]);
    const r = parseFieldDraft({ ...base, type: "select", options: "x, y" }, []);
    expect(r.ok && r.field.options).toEqual(["x", "y"]);
  });
  it("rechaza una clave repetida", () => {
    const first = parseFieldDraft(base, []);
    if (!first.ok) throw new Error("debía ser válido");
    expect(parseFieldDraft(base, [first.field])).toEqual({
      ok: false,
      message: "El identificador ya existe.",
    });
  });
  it("devuelve el primer error de fieldDefinition", () => {
    const r = parseFieldDraft({ ...base, label: "" }, []);
    expect(r.ok).toBe(false);
  });
});

// A field typed but not added would be dropped on save without notice.
describe("hasPendingField", () => {
  it("is false for an untouched draft, even with another type chosen", () => {
    expect(hasPendingField(emptyFieldDraft)).toBe(false);
    expect(hasPendingField({ ...emptyFieldDraft, type: "date" })).toBe(false);
    expect(hasPendingField({ ...emptyFieldDraft, key: "  " })).toBe(false);
  });
  it.each(["key", "label", "options"])("is true with %s written", (name) => {
    expect(hasPendingField({ ...emptyFieldDraft, [name]: "x" })).toBe(true);
  });
});
