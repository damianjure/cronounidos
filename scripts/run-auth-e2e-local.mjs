import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { localPostgresEnvironment } from "./lib/local-postgres.mjs";
import { playwrightArgs } from "./lib/e2e-runner-args.mjs";

const macChrome =
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const prefix = process.env.E2E_BASE_PATH || "";
if (!["", "/crono"].includes(prefix))
  throw new Error("E2E_BASE_PATH inválido.");
const port = prefix ? 3102 : 3101;
// Optional dedicated stack (e.g. a disposable copy of supabase/ with its own
// project_id). The port guards below still apply to whatever it reports.
const workdir = process.env.E2E_SUPABASE_WORKDIR;
if (workdir !== undefined && !existsSync(`${workdir}/supabase/config.toml`))
  throw new Error("E2E_SUPABASE_WORKDIR no contiene supabase/config.toml.");
let status;
try {
  status = JSON.parse(
    execFileSync(
      "supabase",
      ["status", "-o", "json", ...(workdir ? ["--workdir", workdir] : [])],
      { encoding: "utf8" },
    ),
  );
} catch {
  throw new Error(
    "No se pudo leer el estado de Supabase local. Iniciá el stack antes de correr la suite.",
  );
}
const url = status.API_URL;
const db = status.DB_URL;
if (!/^http:\/\/127\.0\.0\.1:54321\/?$/.test(url))
  throw new Error("El stack Supabase local no está en los puertos esperados.");
const env = {
  ...localPostgresEnvironment(db),
  E2E_SUPABASE_URL: url,
  CRONO_ENABLE_TEST_DEMOS: "1",
  E2E_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
  E2E_DB_URL: db,
  E2E_SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY,
  SUPABASE_SECRET_KEY: status.SERVICE_ROLE_KEY,
  E2E_TEST_PASSWORD: randomBytes(24).toString("base64url"),
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
  APP_URL: `http://127.0.0.1:${port}${prefix}`,
  NEXT_PUBLIC_BASE_PATH: prefix,
  NEXT_BUILD_DIR: prefix ? ".next-subpath-e2e" : ".next-auth-e2e",
  PLAYWRIGHT_CHROMIUM_EXECUTABLE:
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
    (process.platform === "darwin" && existsSync(macChrome)
      ? macChrome
      : undefined),
};
for (const [command, args] of [
  ["npm", ["run", "build"]],
  [
    "npx",
    playwrightArgs(
      process.env.E2E_PLAYWRIGHT_CONFIG ||
        (prefix
          ? "playwright.basepath.config.ts"
          : "playwright.authenticated.config.ts"),
      process.argv.slice(2),
    ),
  ],
]) {
  const result = spawnSync(command, args, { env, stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
