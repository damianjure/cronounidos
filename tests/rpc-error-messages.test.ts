import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// Las funciones de la base avisan los errores con texto
// (`raise exception 'Forbidden'`) y la app los reconoce con
// `error.message.includes("Forbidden")`. Si alguien cambia el texto de un
// `raise`, la app deja de reconocerlo y muestra el mensaje genérico sin que
// falle nada. Esta prueba fija el contrato: cada texto que el código busca
// en un error tiene que salir de algún `raise exception` de las migraciones,
// o ser un error propio de Postgres de la lista de abajo.

// Errores que no vienen de un `raise` nuestro sino de Postgres mismo.
const POSTGRES_NATIVE = new Set([
  "duplicate key", // violación de unique: "duplicate key value violates…"
]);

const RECEIVER =
  /\b(?:message|m|msg|text|detail|reason|err|errorMessage)\??\.(toLowerCase\(\)\.)?includes\(\s*"([^"]+)"/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => join(dir, f));
}

const uses = sourceFiles("src").flatMap((file) =>
  [...readFileSync(file, "utf8").matchAll(RECEIVER)].map((match) => ({
    file,
    text: match[2],
    anyCase: match[1] !== undefined,
  })),
);

const raised = readdirSync("supabase/migrations")
  .filter((f) => f.endsWith(".sql"))
  .flatMap((f) =>
    [
      ...readFileSync(join("supabase/migrations", f), "utf8").matchAll(
        /raise\s+exception\s+'((?:[^']|'')*)'/gi,
      ),
    ].map((match) => match[1].replaceAll("''", "'")),
  );

it("encuentra los usos y los mensajes (si no, la prueba no prueba nada)", () => {
  // Tras el PR C casi todo se decide con `isDbError`: quedan los textos sin
  // clave («stale», «in use») y el nativo «duplicate key».
  expect(uses.length).toBeGreaterThan(0);
  expect(raised.length).toBeGreaterThan(1000);
});

it("cada texto que la app busca en un error existe en algún raise de la base", () => {
  const lower = raised.map((m) => m.toLowerCase());
  const missing = uses
    .filter(({ text }) => !POSTGRES_NATIVE.has(text))
    .filter(({ text, anyCase }) =>
      anyCase
        ? !lower.some((m) => m.includes(text.toLowerCase()))
        : !raised.some((m) => m.includes(text)),
    )
    .map(({ file, text }) => `${file}: "${text}"`);
  expect(missing).toEqual([]);
});

it("la lista de errores de Postgres no guarda textos que ya nadie busca", () => {
  const searched = new Set(uses.map((u) => u.text));
  expect([...POSTGRES_NATIVE].filter((t) => !searched.has(t))).toEqual([]);
});
