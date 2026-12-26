import { execFileSync } from "node:child_process";
import { localPostgresEnvironment } from "../../scripts/lib/local-postgres.mjs";

/**
 * A team takes at most 4 Responsables (limit_team_responsibles). The fixture
 * organization is shared by every spec of a run, so a spec that names one must
 * free the seat, or a later spec stops with «Too many responsibles».
 */
export function releaseResponsibleSeats(userIds: string[]) {
  if (!userIds.length) return;
  if (!userIds.every((id) => /^[0-9a-f-]{36}$/i.test(id)))
    throw new Error("Identificadores de fixture inválidos.");
  const db = process.env.E2E_DB_URL!;
  if (!/^postgresql?:\/\/[^@]+@127\.0\.0\.1:54322\/postgres(?:\?.*)?$/.test(db))
    throw new Error("Solo fixtures locales");
  const ids = userIds.map((id) => `'${id}'`).join(",");
  execFileSync(
    "psql",
    [
      "--no-psqlrc",
      db,
      "-v",
      "ON_ERROR_STOP=1",
      "-qc",
      `delete from public.area_roles where level='responsible' and user_id in (${ids})`,
    ],
    { stdio: "pipe", env: localPostgresEnvironment(db) },
  );
}
