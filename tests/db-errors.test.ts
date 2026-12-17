import { describe, expect, it } from "vitest";
import { DB_ERRORS, isDbError, type DbErrorKey } from "@/lib/db-errors";

const entries = Object.entries(DB_ERRORS) as [
  DbErrorKey,
  { code: string; messages: readonly string[] },
][];

describe("isDbError", () => {
  it("reconoce cada clave por su código aunque el mensaje no diga nada", () => {
    for (const [key, { code }] of entries)
      expect(isDbError({ code, message: "otro texto" }, key), key).toBe(true);
  });
  it("el texto viejo sin su código ya no decide (respaldo retirado)", () => {
    for (const [key, { messages }] of entries)
      for (const message of messages)
        expect(isDbError({ code: "P0001", message }, key), message).toBe(false);
    expect(isDbError({ message: "Forbidden" }, "forbidden")).toBe(false);
  });
  it("ni el código ni el texto de una clave se toman por otra", () => {
    for (const [key, { code, messages }] of entries)
      for (const [other] of entries) {
        if (other === key) continue;
        expect(isDbError({ code, message: messages[0] }, other), other).toBe(
          false,
        );
      }
  });
  it("sin error, o sin código ni mensaje, no es ninguno", () => {
    expect(isDbError(null, "personUnavailable")).toBe(false);
    expect(isDbError({ code: null, message: null }, "personUnavailable")).toBe(
      false,
    );
  });
});

describe("tabla de códigos", () => {
  it("cada código es 42501 (sin permiso) o CU + 3 dígitos", () => {
    for (const [key, { code }] of entries)
      expect(code, key).toMatch(
        key === "forbidden" ? /^42501$/ : /^CU[0-5]\d{2}$/,
      );
  });
  it("no se repiten códigos ni textos", () => {
    const codes = entries.map(([, e]) => e.code);
    const messages = entries.flatMap(([, e]) => e.messages);
    expect(new Set(codes).size).toBe(codes.length);
    expect(new Set(messages).size).toBe(messages.length);
  });
});
