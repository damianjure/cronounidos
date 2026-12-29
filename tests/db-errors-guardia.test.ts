// PR C, test guardia: el cliente no decide por el texto del error de la base.
// Falla si aparece en `src` un `message.includes("<texto de DB_ERRORS>")` (o
// `startsWith`, `===`, una regex) fuera de `src/lib/db-errors.ts`. Para decidir
// por un error de la base se usa `isDbError(error, "clave")`.
//
// Quedan fuera a propósito los textos que la base emite sin clave en
// DB_ERRORS («Base team is locked», «Swap is stale», «Resource in use»): no
// están en la tabla, así que este test no los ve.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DB_ERRORS } from "@/lib/db-errors";

const texts = [
  ...new Set(Object.values(DB_ERRORS).flatMap((e) => [...e.messages])),
];

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

// Una decisión por texto: el literal va dentro de un includes / startsWith /
// endsWith / indexOf / match / test, o se compara con === / !==.
const decision = (literal: string) =>
  new RegExp(
    `(?:\\.(?:includes|startsWith|endsWith|indexOf|match|test)\\(\\s*|[!=]==\\s*)(["'\`])${literal}\\1|/[^/\\n]*${literal}[^/\\n]*/[gimsuy]*\\.test\\(|(["'\`])${literal}\\2\\s*[!=]==`,
  );

/** Las líneas de `source` que deciden por alguno de los textos registrados. */
export function textDecisions(source: string, registered = texts) {
  const hits: string[] = [];
  source.split("\n").forEach((line, i) => {
    for (const text of registered) {
      // The pattern needs the literal text: skip the costly regex without it.
      if (!line.includes(text)) continue;
      const literal = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (decision(literal).test(line)) hits.push(`${i + 1}: ${line.trim()}`);
    }
  });
  return [...new Set(hits)];
}

describe("el cliente decide por código, no por texto", () => {
  it("ningún archivo de src decide por un texto de DB_ERRORS", () => {
    const found = sources("src")
      .filter((file) => !file.endsWith("lib/db-errors.ts"))
      .flatMap((file) =>
        textDecisions(readFileSync(file, "utf8")).map(
          (hit) => `${file}:${hit}`,
        ),
      );
    expect(
      found,
      `Usá isDbError(error, "clave"):\n${found.join("\n")}`,
    ).toEqual([]);
    // Lee todo `src`: con la Mac cargada pasa los 30 s del límite global.
  }, 90_000);

  // Negativo: el detector tiene que ver cada forma de decidir por texto.
  it.each([
    'if (error.message.includes("Forbidden")) return null;',
    'if (error.message?.includes("Version conflict")) return 1;',
    'const x = said === "Past deadline" ? 1 : 2;',
    'if (message.startsWith("Meeting closed")) go();',
    "if (/Forbidden/.test(result.error.message)) notFound();",
    'return m.includes("Closed meeting") ? "cerrada" : "datos";',
  ])("detecta %s", (line) => {
    expect(textDecisions(line)).not.toEqual([]);
  });

  it.each([
    'if (isDbError(error, "forbidden")) return null;',
    'const label = "Forbidden";',
    'if (error.message.includes("Base team is locked")) lock();',
    "// «Version conflict» se lee con isDbError",
  ])("no marca %s", (line) => {
    expect(textDecisions(line)).toEqual([]);
  });
});
