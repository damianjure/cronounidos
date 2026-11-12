// Corre tests/concurrency contra el Supabase local (solo 127.0.0.1:54322).
import { execFileSync, spawnSync } from "node:child_process";
import { localPostgresEnvironment } from "./lib/local-postgres.mjs";

const status = JSON.parse(
  execFileSync("supabase", ["status", "-o", "json"], { encoding: "utf8" }),
);
const env = {
  ...localPostgresEnvironment(status.DB_URL),
  E2E_DB_URL: status.DB_URL,
};
const result = spawnSync("npx", ["vitest", "run", "tests/concurrency"], {
  env,
  stdio: "inherit",
});
process.exit(result.status ?? 1);
