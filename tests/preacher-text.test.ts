import { describe, expect, it } from "vitest";
import { preacherRows, preacherText } from "@/lib/preacher";

const id = "11111111-1111-4111-8111-111111111111";
describe("preacherText", () => {
  it("muestra el nombre cuando el servidor lo envió", () => {
    expect(
      preacherText({
        messageId: id,
        hidden: false,
        personId: id,
        name: "Ana Paz",
      }),
    ).toBe("Predicador: Ana Paz");
    expect(
      preacherText({
        messageId: id,
        hidden: true,
        personId: id,
        name: "Ana Paz",
      }),
    ).toBe("Predicador: Ana Paz");
  });
  it("oculto sin nombre: solo «Predicador», sin etiqueta «reservado»", () => {
    const text = preacherText({
      messageId: id,
      hidden: true,
      personId: null,
      name: null,
    });
    expect(text).toBe("Predicador");
    expect(text).not.toMatch(/reservad|oculto/i);
  });
  it("sin predicador no muestra nada", () => {
    expect(preacherText(undefined)).toBeUndefined();
    expect(
      preacherText({
        messageId: id,
        hidden: false,
        personId: null,
        name: null,
      }),
    ).toBeUndefined();
  });
  it("valida la forma que devuelve la base", () => {
    expect(
      preacherRows.safeParse([
        { messageId: id, hidden: true, personId: null, name: null },
      ]).success,
    ).toBe(true);
    expect(preacherRows.safeParse([{ hidden: true }]).success).toBe(false);
  });
});
