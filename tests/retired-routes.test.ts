import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";

const root = join(__dirname, "..");

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sources(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each([
  ["participacion", "cierre"],
  ["participantes", "personas"],
])("la ruta retirada %s redirige a %s sin APP_URL", async (old, now) => {
  vi.stubEnv("APP_URL", "");
  const config = (await import("../next.config")).default;
  const rules = await config.redirects!();
  expect(rules).toContainEqual({
    source: `/cronograma/:id/${old}`,
    destination: `/cronograma/:id/${now}`,
    permanent: false,
  });
});

it("puestos redirige a personas conservando la consulta", async () => {
  vi.stubEnv("APP_URL", "");
  const config = (await import("../next.config")).default;
  const rules = await config.redirects!();
  expect(rules).toContainEqual({
    source: "/cronograma/:id/puestos",
    destination: "/cronograma/:id/personas",
    permanent: false,
  });
});

it("confirmaciones redirige directo a la Bandeja, sin pasar por Respuestas (la consulta viaja con ella)", async () => {
  vi.stubEnv("APP_URL", "");
  const config = (await import("../next.config")).default;
  const rules = (await config.redirects!()).filter(
    (r) => r.source === "/confirmaciones",
  );
  expect(rules).toEqual([
    {
      source: "/confirmaciones",
      destination: "/bandeja?tab=responder",
      permanent: false,
    },
  ]);
});

it.each(["participacion", "participantes", "puestos", "confirmaciones"])(
  "ningún archivo de src enlaza a la ruta retirada %s",
  (old) => {
    const pattern = new RegExp(`/${old}(?![a-z])`);
    const offenders = sources(join(root, "src")).filter((file) =>
      pattern.test(readFileSync(file, "utf8")),
    );
    expect(offenders).toEqual([]);
  },
);
