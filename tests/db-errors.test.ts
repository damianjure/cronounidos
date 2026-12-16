import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DB_ERRORS, isDbError } from "@/lib/db-errors";

describe("isDbError", () => {
  it("reconoce el código nuevo aunque el mensaje no diga nada", () => {
    expect(
      isDbError({ code: "CU101", message: "otro texto" }, "personUnavailable"),
    ).toBe(true);
  });
  it("reconoce el texto viejo si todavía no llega el código (migración sin aplicar)", () => {
    expect(
      isDbError({ message: "Person unavailable" }, "personUnavailable"),
    ).toBe(true);
  });
  it("no confunde otros errores", () => {
    expect(
      isDbError({ code: "42501", message: "Forbidden" }, "personUnavailable"),
    ).toBe(false);
    expect(isDbError(null, "personUnavailable")).toBe(false);
    expect(isDbError({ code: null, message: null }, "personUnavailable")).toBe(
      false,
    );
  });
});

// El registro y la base tienen que decir lo mismo: cada código del registro lo
// tiene que emitir alguna migración con su texto, y ninguna migración puede
// usar un código `CU` que el registro no conozca (así no hay códigos sueltos
// que el cliente nunca lee, ni dos significados para el mismo código).
const sql = readdirSync("supabase/migrations")
  .filter((f) => f.endsWith(".sql"))
  .map((f) => readFileSync(join("supabase/migrations", f), "utf8"))
  .join("\n");

describe("códigos de error: registro de la app ↔ migraciones", () => {
  it("cada código del registro sale de un raise con su texto", () => {
    for (const [key, { code, legacyText }] of Object.entries(DB_ERRORS)) {
      const raise = new RegExp(
        `raise\\s+exception\\s+'{1,2}${legacyText}'{1,2}[^;]*errcode\\s*=\\s*'{1,2}${code}'{1,2}`,
        "i",
      );
      expect(
        raise.test(sql),
        `${key}: ningún raise '${legacyText}' con ${code}`,
      ).toBe(true);
    }
  });
  it("no hay códigos CU en las migraciones fuera del registro", () => {
    const known = new Set(Object.values(DB_ERRORS).map((e) => e.code));
    const used = new Set(
      [...sql.matchAll(/errcode\s*=\s*''?(CU\d{3})''?/gi)].map((m) => m[1]),
    );
    expect([...used].filter((c) => !known.has(c as never))).toEqual([]);
  });
  it("los códigos del registro no se repiten", () => {
    const codes = Object.values(DB_ERRORS).map((e) => e.code);
    expect(new Set(codes).size).toBe(codes.length);
  });
});
