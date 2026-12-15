#!/usr/bin/env node
// Crea una migración vacía con una versión que se ordena después de todas las
// existentes: `npm run migracion:nueva -- nombre_en_snake_case`.
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { nextMigrationVersion } from "./lib/migration-version.mjs";

const dir = "supabase/migrations";
const name = process.argv[2] ?? "";
if (!/^[a-z0-9_]+$/.test(name)) {
  console.error(
    "Uso: npm run migracion:nueva -- nombre_en_snake_case (solo a-z, 0-9 y _).",
  );
  process.exit(1);
}
const file = join(dir, `${nextMigrationVersion(readdirSync(dir))}_${name}.sql`);
if (existsSync(file)) {
  console.error(`Ya existe ${file}.`);
  process.exit(1);
}
writeFileSync(file, "");
console.log(file);
