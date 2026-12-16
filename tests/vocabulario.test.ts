import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Paso 13 · Vocabulario (decisión del 16/11/2026): en lo que ve la persona se
// dice «equipo», no «área»; «Admin» para el rol, no «administrador». Los
// identificadores y las rutas (mi-area, area-prep…) no cambian: solo se
// vigila el texto, así que se ignoran los comentarios y las palabras sin tilde.

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

function withoutComments(code: string) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");
}

const files = sources("src").filter(
  // Lista de contraseñas prohibidas y textos que emite la base (se comparan,
  // no se muestran): no son textos para la persona.
  (file) =>
    !file.endsWith("password-policy.ts") && !file.endsWith("lib/db-errors.ts"),
);

function offenders(pattern: RegExp) {
  return files.flatMap((file) =>
    withoutComments(readFileSync(file, "utf8"))
      .split("\n")
      .filter((line) => pattern.test(line))
      .map((line) => `${file}: ${line.trim()}`),
  );
}

describe("vocabulario visible", () => {
  it("dice «equipo» y no «área» en archivos de interfaz", () => {
    expect(offenders(/[Áá]reas?(?![a-zñ])/)).toEqual([]);
  });

  it("dice «Admin» y no «administrador» para el rol", () => {
    expect(offenders(/[Aa]dministrador(es)?(?![a-zñ])/)).toEqual([]);
  });

  it("«Planificación» ya no nombra una sección ni un rol", () => {
    expect(
      offenders(
        /(Planificador|planificador|para planificación|a planificación|Planificación (los|rechazó))/,
      ),
    ).toEqual([]);
  });

  it("«Producción» ya no nombra un rol", () => {
    expect(offenders(/Producción/)).toEqual([]);
  });

  it("el rol se llama «Integrante», no «Colabora» (decisión 25/11/2026)", () => {
    expect(offenders(/Colabora(?![a-zñ])/)).toEqual([]);
  });

  it("los mensajes no nombran la infraestructura", () => {
    expect(
      offenders(
        /"[^"]*\b(Supabase Auth|membresía en Supabase|Staffing conflict)\b[^"]*"/,
      ),
    ).toEqual([]);
  });

  it("«Administración» solo es título de sección; el rol se llama «Admin»", () => {
    const allowed = [
      "lib/nav.ts", // ítem de menú de la sección
      "lib/directory-presentation.ts", // traduce la etiqueta de la base a «Admin»
    ];
    expect(
      offenders(/Administración/).filter(
        (line) => !allowed.some((file) => line.includes(file)),
      ),
    ).toEqual([]);
  });
});
