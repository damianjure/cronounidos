import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  MIGRATION_NAME,
  formatVersion,
  latestVersion,
  nextMigrationVersion,
  parseVersion,
} from "../scripts/lib/migration-version.mjs";

const DIR = "supabase/migrations";
const DAY = 24 * 60 * 60 * 1000;
const files = readdirSync(DIR).filter((file) => file.endsWith(".sql"));

// Las migraciones de la rama principal (el punto donde esta rama se separó).
// Sin historia de git (clon sin origin/main o demasiado corto) no hay con qué
// comparar y la prueba de orden se saltea.
function baseFiles(): string[] | null {
  try {
    const git = (...args: string[]) =>
      execFileSync("git", args, {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
    const base = git("merge-base", "HEAD", "origin/main");
    return git("ls-tree", "--name-only", base, `${DIR}/`)
      .split("\n")
      .filter(Boolean)
      .map((path) => path.slice(DIR.length + 1));
  } catch {
    return null;
  }
}
const base = baseFiles();

describe("nombres de migraciones", () => {
  it("siguen AAAAMMDDHHMMSS_nombre.sql", () => {
    expect(files.filter((file) => !MIGRATION_NAME.test(file))).toEqual([]);
  });

  it("no repiten versión", () => {
    const versions = files.map((file) => file.slice(0, 14));
    const repeated = versions.filter((v, i) => versions.indexOf(v) !== i);
    expect(repeated).toEqual([]);
  });
});

describe.skipIf(!base)("migraciones nuevas respecto de main", () => {
  const known = new Set(base ?? []);
  const added = files.filter((file) => !known.has(file));
  const latest = latestVersion(base ?? []);

  // Cinco migraciones viejas tienen horas que no existen (hora 24, minuto 90):
  // ya están aplicadas y no se renombran, pero las nuevas llevan una fecha real.
  it("tienen una fecha real", () => {
    expect(added.filter((file) => !parseVersion(file.slice(0, 14)))).toEqual(
      [],
    );
  });

  it("se ordenan después de todas las de main (npm run migracion:nueva)", () => {
    const early = added.filter((file) => latest && file.slice(0, 14) <= latest);
    expect(early).toEqual([]);
  });

  it("no inventan fechas futuras más allá de lo necesario", () => {
    const floor = Math.max(
      latest ? parseVersion(latest)!.getTime() : 0,
      Date.now(),
    );
    const limit = formatVersion(new Date(floor + DAY));
    const far = added.filter((file) => file.slice(0, 14) > limit);
    expect(far).toEqual([]);
  });
});

describe("nextMigrationVersion", () => {
  const now = new Date(Date.UTC(2026, 11, 15, 22, 30, 5));

  it("usa la hora actual cuando todas las existentes son anteriores", () => {
    expect(nextMigrationVersion(["20261201000000_a.sql"], now)).toBe(
      "20261215223005",
    );
    expect(nextMigrationVersion([], now)).toBe("20261215223005");
  });

  it("va un minuto después de la última si esa está en el futuro", () => {
    expect(
      nextMigrationVersion(
        ["20261201000000_a.sql", "20270218120000_b.sql", "notas.md"],
        now,
      ),
    ).toBe("20270218120100");
  });

  it("cambia de día y de año sin inventar horas inválidas", () => {
    expect(nextMigrationVersion(["20271231235959_a.sql"], now)).toBe(
      "20280101000059",
    );
  });

  it("sigue después de una versión vieja que no es una hora real", () => {
    expect(nextMigrationVersion(["20271216240000_a.sql"], now)).toBe(
      "20271217000100",
    );
  });

  it("parseVersion rechaza fechas que no existen", () => {
    expect(parseVersion("20270230120000")).toBeNull();
    expect(parseVersion("20270218126000")).toBeNull();
    expect(parseVersion("20270218120000")?.toISOString()).toBe(
      "2027-02-18T12:00:00.000Z",
    );
  });
});
